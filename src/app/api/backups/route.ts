import { z } from 'zod';
import { db } from '@/lib/db';
import { requiredText, text } from '@/lib/api-schemas';
import { adminRoute, notFound, parse } from '@/lib/nexdeploy/admin-route';

/**
 * A register of backups that were taken outside NexDeploy, for example at the vendor.
 * Backups that this software takes itself are made through /api/nexdeploy/ops.
 */
export const GET = adminRoute('server', async ({ query }) => {
  const backups = await db.getBackups(query.get('userId') || undefined);
  return { count: backups.length, backups };
});

const schema = z.object({
  userId: requiredText(80),
  serviceId: text(80).optional(),
  serverName: requiredText(200),
  domain: requiredText(253),
  sizeMB: z.coerce.number().positive(),
  type: z.enum(['automated_daily', 'manual_snapshot']).default('manual_snapshot'),
  status: z.enum(['completed', 'in_progress', 'failed']),
  datacenter: requiredText(200),
});

export const POST = adminRoute('server', async ({ body, session }) => {
  const input = parse(schema, body);
  const user = await db.getUserById(input.userId);
  if (!user) throw notFound('Customer');
  const backup = await db.createBackup({ ...input, userName: user.name });
  await db.addLog({
    type: 'server',
    action: 'Backup Recorded',
    detail: `Recorded backup ${backup.id} of ${input.serverName} (${input.domain}).`,
    actor: session.name,
  });
  return { backup };
});

export const DELETE = adminRoute('server', async ({ query }) => {
  if (!(await db.deleteBackup(query.get('id') || ''))) throw notFound('Backup');
  return { message: 'Backup record deleted' };
});
