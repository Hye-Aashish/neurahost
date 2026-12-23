import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdmin, getClientIp } from '@/lib/auth';
import { repos, DEFAULT_ORG_ID, genId, recordAudit } from '@/lib/mongo/repositories';
import { encryptVaultSecret, decryptVaultSecret, maskSecret } from '@/lib/nexdeploy/crypto';

const entrySchema = z.object({
  label: z.string().min(1).max(120),
  type: z.enum(['app_admin', 'database', 'ssh', 'sftp', 'api_key', 'external', 'custom']),
  loginUrl: z.string().max(500).optional(),
  hostname: z.string().max(255).optional(),
  port: z.coerce.number().int().min(1).max(65535).optional(),
  username: z.string().max(200).optional(),
  secret: z.string().min(1).max(4000),
  clientId: z.string().optional(),
  projectId: z.string().optional(),
  applicationId: z.string().optional(),
  visibleToClient: z.boolean().optional().default(false),
  notes: z.string().max(1000).optional(),
});

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const entries = await repos.vaultEntries.list({ orgId: DEFAULT_ORG_ID }, { limit: 100, sort: { updatedAt: -1 } });
  return NextResponse.json({
    success: true,
    entries: entries.map((e) => ({
      ...e,
      secretMasked: maskSecret(decryptVaultSecret(e.secretEnc)),
      secretEnc: undefined,
    })),
  });
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const body = await req.json();

  if (body.action === 'reveal') {
    const entry = await repos.vaultEntries.getById(body.id);
    if (!entry) return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
    await recordAudit({
      actorId: auth.session.id,
      actorName: auth.session.name,
      actorRole: auth.session.role,
      action: 'vault.reveal',
      category: 'vault',
      targetId: entry.id,
      detail: `Admin revealed secret for "${entry.label}" (${entry.type})`,
      ip: getClientIp(req),
    });
    return NextResponse.json(
      { success: true, secret: decryptVaultSecret(entry.secretEnc) },
      { headers: { 'Cache-Control': 'no-store, private' } }
    );
  }

  if (body.action === 'rotate') {
    if (!body.id || !body.newSecret) return NextResponse.json({ error: 'id and newSecret required' }, { status: 400 });
    const now = new Date().toISOString();
    const updated = await repos.vaultEntries.updateById(body.id, {
      secretEnc: encryptVaultSecret(String(body.newSecret)),
      lastRotatedAt: now,
      updatedAt: now,
    });
    await recordAudit({
      actorId: auth.session.id,
      actorName: auth.session.name,
      actorRole: auth.session.role,
      action: 'vault.rotate',
      category: 'vault',
      targetId: body.id,
      detail: `Rotated secret for vault entry ${body.id}`,
      ip: getClientIp(req),
    });
    return NextResponse.json({ success: Boolean(updated) });
  }

  const parsed = entrySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid credential input' }, { status: 400 });
  }
  const d = parsed.data;
  const now = new Date().toISOString();
  const entry = await repos.vaultEntries.insert({
    id: genId('vlt'),
    orgId: DEFAULT_ORG_ID,
    label: d.label.trim(),
    type: d.type,
    loginUrl: d.loginUrl,
    hostname: d.hostname,
    port: d.port,
    username: d.username,
    secretEnc: encryptVaultSecret(d.secret),
    clientId: d.clientId || undefined,
    projectId: d.projectId || undefined,
    applicationId: d.applicationId || undefined,
    visibleToClient: d.visibleToClient,
    notes: d.notes,
    lastRotatedAt: now,
    createdAt: now,
    updatedAt: now,
  });

  await recordAudit({
    actorId: auth.session.id,
    actorName: auth.session.name,
    actorRole: auth.session.role,
    action: 'vault.created',
    category: 'vault',
    targetId: entry.id,
    detail: `Stored encrypted credential "${entry.label}" (visibleToClient=${entry.visibleToClient})`,
    ip: getClientIp(req),
  });
  return NextResponse.json({ success: true, entry: { ...entry, secretEnc: undefined, secretMasked: maskSecret(d.secret) } });
}

export async function PATCH(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const body = await req.json();
  if (!body.id) return NextResponse.json({ error: 'id required' }, { status: 400 });
  const updated = await repos.vaultEntries.updateById(body.id, {
    visibleToClient: Boolean(body.visibleToClient),
    updatedAt: new Date().toISOString(),
  });
  return NextResponse.json({ success: Boolean(updated) });
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if (auth.errorResponse) return auth.errorResponse;
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
  await repos.vaultEntries.deleteById(id);
  return NextResponse.json({ success: true });
}
