import { repos, DEFAULT_ORG_ID, genId } from '@/lib/mongo/repositories';
import { adminRoute, ApiError, notFound } from '@/lib/nexdeploy/admin-route';
import * as cloudflare from '@/lib/nexdeploy/cloudflare';
import { decryptVaultSecret, encryptVaultSecret } from '@/lib/nexdeploy/crypto';

const org = { orgId: DEFAULT_ORG_ID };

async function syncZones(integrationId: string, token: string): Promise<number> {
  const zones = await cloudflare.listCloudflareZones(token);
  const now = new Date().toISOString();
  for (const z of zones) {
    await repos.cloudflareZones.upsert(
      { integrationId, zoneId: z.id },
      { id: genId('cfz'), ...org, integrationId, zoneId: z.id, name: z.name, status: z.status, syncedAt: now }
    );
  }
  // Zones that left the account must not stay selectable.
  await repos.cloudflareZones.deleteMany({ integrationId, zoneId: { $nin: zones.map((z) => z.id) } });
  await repos.cloudflareIntegrations.updateById(integrationId, { zonesCount: zones.length, lastVerifiedAt: now, status: 'verified' });
  return zones.length;
}

export const GET = adminRoute('cloudflare', async () => {
  const [integrations, zones] = await Promise.all([
    repos.cloudflareIntegrations.listAll(org),
    repos.cloudflareZones.listAll(org, { name: 1 }),
  ]);
  return { integrations: integrations.map(({ tokenEnc, ...i }) => ({ ...i, hasToken: Boolean(tokenEnc) })), zones };
});

export const POST = adminRoute('cloudflare', async ({ body, session, audit }) => {
  const action = body.action || 'add_integration';
  if (action === 'add_integration') {
    const label = String(body.label || '').trim();
    const token = String(body.token || '').trim();
    if (!label || !token) throw new ApiError('Enter a label and an API token');
    await cloudflare.verifyCloudflareToken(token);
    const now = new Date().toISOString();
    const { tokenEnc, ...integration } = await repos.cloudflareIntegrations.insert({
      id: genId('cf'),
      ...org,
      label,
      tokenEnc: encryptVaultSecret(token),
      status: 'verified',
      lastVerifiedAt: now,
      zonesCount: 0,
      createdAt: now,
    });
    const zonesCount = await syncZones(integration.id, token);
    await audit('cloudflare.connected', `Connected Cloudflare account ${label} (${zonesCount} zones)`, integration.id);
    return { integration: { ...integration, zonesCount, hasToken: true }, zonesCount };
  }

  const integration = await repos.cloudflareIntegrations.getById(body.integrationId);
  if (!integration) throw notFound('Cloudflare account');
  if (action === 'delete_integration') {
    await repos.cloudflareZones.deleteMany({ integrationId: integration.id });
    await repos.cloudflareIntegrations.deleteById(integration.id);
    await audit('cloudflare.disconnected', `Disconnected ${integration.label}. DNS records were not changed.`, integration.id);
    return {};
  }
  const token = decryptVaultSecret(integration.tokenEnc);
  if (!token) throw new ApiError('The saved token could not be decrypted. Connect the account again.');
  if (action === 'sync_zones') return { zonesCount: await syncZones(integration.id, token) };

  const zone = await repos.cloudflareZones.findOne({ integrationId: integration.id, zoneId: String(body.zoneId || '') });
  if (!zone) throw notFound('Zone');
  switch (action) {
    case 'assign_client': {
      await repos.cloudflareZones.updateById(zone.id, { clientId: body.clientId || undefined });
      await audit('cloudflare.zone_assigned', `Assigned ${zone.name} to ${body.clientId || 'nobody'}`, zone.zoneId);
      return {};
    }
    case 'list_dns': {
      const [records, history, sslMode] = await Promise.all([
        cloudflare.listCloudflareDnsRecords(token, zone.zoneId),
        repos.dnsHistory.list({ domainId: zone.zoneId }, { limit: 20, sort: { createdAt: -1 } }),
        cloudflare.getCloudflareSslSetting(token, zone.zoneId),
      ]);
      return { records, history, sslMode };
    }
    case 'upsert_dns': {
      const record = cloudflare.parseDnsRecord(body.record);
      const saved = await cloudflare.upsertCloudflareDnsRecord(token, zone.zoneId, record);
      await cloudflare.recordDnsChange(zone.zoneId, 'upsert', record, session.name);
      await audit('cloudflare.dns_upsert', `${record.type} ${record.name} -> ${record.content}`, zone.zoneId);
      return { record: saved };
    }
    case 'delete_dns': {
      const record = (await cloudflare.listCloudflareDnsRecords(token, zone.zoneId)).find((r) => r.id === body.recordId);
      if (!record) throw notFound('DNS record');
      await cloudflare.deleteCloudflareDnsRecord(token, zone.zoneId, record.id);
      await cloudflare.recordDnsChange(zone.zoneId, 'delete', record, session.name);
      await audit('cloudflare.dns_delete', `Deleted ${record.type} ${record.name} (${record.content})`, zone.zoneId);
      return {};
    }
    case 'purge_cache':
      await cloudflare.purgeCloudflareCache(token, zone.zoneId);
      await audit('cloudflare.cache_purged', `Purged the cache of ${zone.name}`, zone.zoneId);
      return {};
    default:
      throw new ApiError('Unknown action');
  }
});
