import { z } from 'zod';
import { db } from '@/lib/db';
import { requiredText } from '@/lib/api-schemas';
import { adminRoute, parse } from '@/lib/nexdeploy/admin-route';

export const GET = adminRoute('auth', async () => {
  const logs = await db.getLogs();
  return { count: logs.length, logs };
});

const schema = z.object({
  type: z.enum(['auth', 'order', 'server', 'ticket', 'crm', 'plan', 'system']).default('system'),
  action: requiredText(150),
  detail: requiredText(1000),
});

/** Adds a note to the log. It is always signed with the name of the person who wrote it. */
export const POST = adminRoute('auth', async ({ body, session }) => {
  await db.addLog({ ...parse(schema, body), actor: session.name });
  return { message: 'Log added' };
});
