import { Db, IndexDescription } from 'mongodb';
import { getMongoDb } from '../mongodb';
import { NX_COLLECTIONS } from './collections';

const DAY_SEC = 86400;

export const NX_INDEX_SPECS: Record<string, IndexDescription[]> = {
  [NX_COLLECTIONS.organizations]: [
    { key: { id: 1 }, unique: true, name: 'uq_org_id' },
    { key: { slug: 1 }, unique: true, name: 'uq_org_slug' },
  ],
  [NX_COLLECTIONS.roles]: [
    { key: { id: 1 }, unique: true, name: 'uq_role_id' },
    { key: { orgId: 1, slug: 1 }, unique: true, name: 'uq_role_org_slug' },
  ],
  [NX_COLLECTIONS.sessions]: [
    { key: { jti: 1 }, unique: true, name: 'uq_sess_jti' },
    { key: { userId: 1, revoked: 1 }, name: 'idx_sess_user_revoked' },
    { key: { expiresAtDate: 1 }, expireAfterSeconds: 0, name: 'ttl_sess_expiry' },
  ],
  [NX_COLLECTIONS.loginHistory]: [
    { key: { userId: 1, createdAt: -1 }, name: 'idx_login_user_ts' },
    { key: { createdAtDate: 1 }, expireAfterSeconds: 180 * DAY_SEC, name: 'ttl_login_180d' },
  ],
  [NX_COLLECTIONS.clientPermissions]: [
    { key: { clientId: 1 }, unique: true, name: 'uq_cperm_client' },
    { key: { orgId: 1 }, name: 'idx_cperm_org' },
  ],
  [NX_COLLECTIONS.brandingSettings]: [
    { key: { orgId: 1 }, unique: true, name: 'uq_branding_org' },
  ],
  [NX_COLLECTIONS.platformSettings]: [
    { key: { orgId: 1 }, unique: true, name: 'uq_platform_org' },
  ],
  [NX_COLLECTIONS.subscriptions]: [
    { key: { id: 1 }, unique: true, name: 'uq_sub_id' },
    { key: { clientId: 1, status: 1 }, name: 'idx_sub_client_status' },
    { key: { expiryDate: 1, status: 1 }, name: 'idx_sub_expiry_status' },
  ],
  [NX_COLLECTIONS.paymentIntents]: [
    { key: { id: 1 }, unique: true, name: 'uq_payint_id' },
    { key: { providerOrderId: 1 }, name: 'idx_payint_provider_order' },
    { key: { userId: 1, createdAt: -1 }, name: 'idx_payint_user_ts' },
  ],
  [NX_COLLECTIONS.counters]: [{ key: { id: 1 }, unique: true, name: 'uq_counter_id' }],
  [NX_COLLECTIONS.payments]: [
    { key: { id: 1 }, unique: true, name: 'uq_pay_id' },
    { key: { subscriptionId: 1 }, name: 'idx_pay_sub' },
    { key: { orderId: 1 }, name: 'idx_pay_order' },
    { key: { paidAt: -1 }, name: 'idx_pay_ts' },
  ],
  [NX_COLLECTIONS.servers]: [
    { key: { id: 1 }, unique: true, name: 'uq_srv_id' },
    { key: { publicIp: 1, sshPort: 1 }, unique: true, name: 'uq_srv_ip_port' },
    { key: { orgId: 1, group: 1, status: 1 }, name: 'idx_srv_org_group_status' },
  ],
  [NX_COLLECTIONS.serverCredentials]: [
    { key: { serverId: 1 }, unique: true, name: 'uq_srvcred_server' },
  ],
  [NX_COLLECTIONS.serverInventory]: [
    { key: { serverId: 1, scannedAt: -1 }, name: 'idx_srvinv_server_ts' },
  ],
  [NX_COLLECTIONS.firewallRules]: [
    { key: { id: 1 }, unique: true, name: 'uq_fw_id' },
    { key: { serverId: 1, port: 1, protocol: 1 }, name: 'idx_fw_server_port' },
  ],
  [NX_COLLECTIONS.projects]: [
    { key: { id: 1 }, unique: true, name: 'uq_proj_id' },
    { key: { orgId: 1, clientId: 1 }, name: 'idx_proj_org_client' },
    { key: { orgId: 1, slug: 1 }, unique: true, name: 'uq_proj_org_slug' },
  ],
  [NX_COLLECTIONS.environments]: [
    { key: { id: 1 }, unique: true, name: 'uq_env_id' },
    { key: { projectId: 1, slug: 1 }, unique: true, name: 'uq_env_proj_slug' },
  ],
  [NX_COLLECTIONS.applications]: [
    { key: { id: 1 }, unique: true, name: 'uq_app_id' },
    { key: { projectId: 1, environmentId: 1 }, name: 'idx_app_proj_env' },
    { key: { serverId: 1, status: 1 }, name: 'idx_app_server_status' },
    { key: { repositoryId: 1, branch: 1 }, name: 'idx_app_repo_branch' },
    { key: { clientId: 1 }, name: 'idx_app_client' },
  ],
  [NX_COLLECTIONS.serviceDependencies]: [
    { key: { projectId: 1 }, name: 'idx_sdep_proj' },
    { key: { sourceAppId: 1, targetAppId: 1 }, unique: true, name: 'uq_sdep_edge' },
  ],
  [NX_COLLECTIONS.portReservations]: [
    { key: { id: 1 }, unique: true, name: 'uq_port_id' },
    { key: { serverId: 1, port: 1 }, unique: true, name: 'uq_port_server_port' },
    { key: { applicationId: 1 }, name: 'idx_port_app' },
  ],
  [NX_COLLECTIONS.runtimeProcesses]: [
    { key: { id: 1 }, unique: true, name: 'uq_rt_id' },
    { key: { serverId: 1, pm2Name: 1 }, unique: true, name: 'uq_rt_server_name' },
    { key: { applicationId: 1 }, name: 'idx_rt_app' },
  ],
  [NX_COLLECTIONS.envVariables]: [
    { key: { id: 1 }, unique: true, name: 'uq_envvar_id' },
    { key: { applicationId: 1, environmentId: 1, key: 1 }, unique: true, name: 'uq_envvar_app_env_key' },
  ],
  [NX_COLLECTIONS.gitIntegrations]: [
    { key: { id: 1 }, unique: true, name: 'uq_gitint_id' },
    { key: { orgId: 1, provider: 1 }, name: 'idx_gitint_org_prov' },
  ],
  [NX_COLLECTIONS.repositories]: [
    { key: { id: 1 }, unique: true, name: 'uq_repo_id' },
    { key: { integrationId: 1, fullName: 1 }, unique: true, name: 'uq_repo_int_name' },
  ],
  [NX_COLLECTIONS.webhookDeliveries]: [
    { key: { deliveryId: 1 }, unique: true, name: 'uq_wh_delivery' },
    { key: { repositoryId: 1, receivedAt: -1 }, name: 'idx_wh_repo_ts' },
    { key: { receivedAtDate: 1 }, expireAfterSeconds: 30 * DAY_SEC, name: 'ttl_wh_30d' },
  ],
  [NX_COLLECTIONS.deployments]: [
    { key: { id: 1 }, unique: true, name: 'uq_dep_id' },
    { key: { applicationId: 1, createdAt: -1 }, name: 'idx_dep_app_ts' },
    { key: { status: 1, createdAt: -1 }, name: 'idx_dep_status_ts' },
  ],
  [NX_COLLECTIONS.deploymentLogs]: [
    { key: { deploymentId: 1, seq: 1 }, name: 'idx_deplog_dep_seq' },
    { key: { createdAtDate: 1 }, expireAfterSeconds: 90 * DAY_SEC, name: 'ttl_deplog_90d' },
  ],
  [NX_COLLECTIONS.deploymentLocks]: [
    { key: { applicationId: 1 }, unique: true, name: 'uq_deplock_app' },
    { key: { expiresAtDate: 1 }, expireAfterSeconds: 0, name: 'ttl_deplock_expiry' },
  ],
  [NX_COLLECTIONS.releases]: [
    { key: { id: 1 }, unique: true, name: 'uq_rel_id' },
    { key: { applicationId: 1, createdAt: -1 }, name: 'idx_rel_app_ts' },
  ],
  [NX_COLLECTIONS.jobs]: [
    { key: { id: 1 }, unique: true, name: 'uq_job_id' },
    { key: { status: 1, runAt: 1, priority: -1 }, name: 'idx_job_poll' },
  ],
  [NX_COLLECTIONS.cloudflareIntegrations]: [
    { key: { id: 1 }, unique: true, name: 'uq_cfint_id' },
    { key: { orgId: 1 }, name: 'idx_cfint_org' },
  ],
  [NX_COLLECTIONS.cloudflareZones]: [
    { key: { integrationId: 1, zoneId: 1 }, unique: true, name: 'uq_cfzone_int_zone' },
    { key: { name: 1 }, name: 'idx_cfzone_name' },
  ],
  [NX_COLLECTIONS.domains]: [
    { key: { id: 1 }, unique: true, name: 'uq_nxdom_id' },
    { key: { fqdn: 1 }, unique: true, name: 'uq_nxdom_fqdn' },
    { key: { applicationId: 1 }, name: 'idx_nxdom_app' },
    { key: { serverId: 1 }, name: 'idx_nxdom_server' },
  ],
  [NX_COLLECTIONS.dnsHistory]: [
    { key: { domainId: 1, createdAt: -1 }, name: 'idx_dnshist_dom_ts' },
    { key: { createdAtDate: 1 }, expireAfterSeconds: 90 * DAY_SEC, name: 'ttl_dnshist_90d' },
  ],
  [NX_COLLECTIONS.sslCertificates]: [
    { key: { id: 1 }, unique: true, name: 'uq_ssl_id' },
    { key: { domain: 1, serverId: 1 }, name: 'idx_ssl_dom_srv' },
    { key: { expiresAt: 1 }, name: 'idx_ssl_exp' },
  ],
  [NX_COLLECTIONS.dbConnections]: [
    { key: { id: 1 }, unique: true, name: 'uq_dbconn_id' },
    { key: { orgId: 1, engine: 1 }, name: 'idx_dbconn_org_engine' },
    { key: { clientId: 1 }, name: 'idx_dbconn_client' },
  ],
  [NX_COLLECTIONS.dbBindings]: [
    { key: { id: 1 }, unique: true, name: 'uq_dbbind_id' },
    { key: { applicationId: 1, connectionId: 1, envKey: 1 }, unique: true, name: 'uq_dbbind_app_conn_key' },
  ],
  [NX_COLLECTIONS.dbBackups]: [
    { key: { id: 1 }, unique: true, name: 'uq_dbbak_id' },
    { key: { connectionId: 1, createdAt: -1 }, name: 'idx_dbbak_conn_ts' },
  ],
  [NX_COLLECTIONS.dbQueryHistory]: [
    { key: { connectionId: 1, createdAt: -1 }, name: 'idx_dbqh_conn_ts' },
    { key: { createdAtDate: 1 }, expireAfterSeconds: 30 * DAY_SEC, name: 'ttl_dbqh_30d' },
  ],
  [NX_COLLECTIONS.vaultEntries]: [
    { key: { id: 1 }, unique: true, name: 'uq_vault_id' },
    { key: { orgId: 1, clientId: 1 }, name: 'idx_vault_org_client' },
    { key: { applicationId: 1 }, name: 'idx_vault_app' },
  ],
  [NX_COLLECTIONS.resourceMetrics]: [
    { key: { targetType: 1, targetId: 1, ts: -1 }, name: 'idx_metric_target_ts' },
    { key: { tsDate: 1 }, expireAfterSeconds: 30 * DAY_SEC, name: 'ttl_metric_30d' },
  ],
  [NX_COLLECTIONS.healthChecks]: [
    { key: { id: 1 }, unique: true, name: 'uq_hc_id' },
    { key: { targetId: 1, enabled: 1 }, name: 'idx_hc_target_enabled' },
  ],
  [NX_COLLECTIONS.alerts]: [
    { key: { id: 1 }, unique: true, name: 'uq_alert_id' },
    { key: { fingerprint: 1, status: 1 }, name: 'idx_alert_fp_status' },
    { key: { createdAt: -1 }, name: 'idx_alert_ts' },
  ],
  [NX_COLLECTIONS.notifications]: [
    { key: { id: 1 }, unique: true, name: 'uq_notif_id' },
    { key: { userId: 1, read: 1, createdAt: -1 }, name: 'idx_notif_user_read' },
    { key: { createdAtDate: 1 }, expireAfterSeconds: 90 * DAY_SEC, name: 'ttl_notif_90d' },
  ],
  [NX_COLLECTIONS.auditLogs]: [
    { key: { id: 1 }, unique: true, name: 'uq_audit_id' },
    { key: { orgId: 1, createdAt: -1 }, name: 'idx_audit_org_ts' },
    { key: { actorId: 1, action: 1 }, name: 'idx_audit_actor_action' },
    { key: { targetId: 1 }, name: 'idx_audit_target' },
  ],
  [NX_COLLECTIONS.backups]: [
    { key: { id: 1 }, unique: true, name: 'uq_nxbak_id' },
    { key: { orgId: 1, type: 1, createdAt: -1 }, name: 'idx_nxbak_org_type_ts' },
  ],
};

export async function ensureAllIndexes(targetDb?: Db): Promise<{ created: number; errors: string[] }> {
  const db = targetDb || (await getMongoDb());
  let created = 0;
  const errors: string[] = [];

  for (const [colName, indexes] of Object.entries(NX_INDEX_SPECS)) {
    try {
      await db.collection(colName).createIndexes(indexes);
      created += indexes.length;
    } catch (err: any) {
      errors.push(`${colName}: ${err?.message || 'index error'}`);
    }
  }
  return { created, errors };
}

export async function ensureIndexesOnce(): Promise<void> {
  if (!global._nxIndexesEnsured) {
    global._nxIndexesEnsured = ensureAllIndexes()
      .then(({ errors }) => {
        if (errors.length) console.error('[mongodb] some indexes could not be created:', errors.join('; '));
      })
      .catch(() => {
        global._nxIndexesEnsured = undefined;
      });
  }
  return global._nxIndexesEnsured;
}
