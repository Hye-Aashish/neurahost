import { z } from 'zod';
import { db } from '@/lib/db';
import { defined, money, requiredText, text } from '@/lib/api-schemas';
import { adminRoute, ApiError, notFound, parse } from '@/lib/nexdeploy/admin-route';

type Params = { id: string };

export const GET = adminRoute<Params>('billing', async (_ctx, { id }) => {
  const client = await db.getCrmClientById(id);
  if (!client) throw notFound('Client');
  return { client };
});

const schema = z.object({
  name: requiredText(120).optional(),
  email: z.string().trim().toLowerCase().pipe(z.email()).optional(),
  phone: text(32).optional(),
  company: text(200).optional(),
  gstin: text(32).toUpperCase().optional(),
  city: text(120).optional(),
  state: text(120).optional(),
  stage: z.enum(['lead', 'contacted', 'proposal', 'active', 'vip', 'inactive']).optional(),
  leadSource: text(120).optional(),
  dealValueINR: money.optional(),
  assignedRep: text(120).optional(),
});

export const PATCH = adminRoute<Params>('billing', async ({ body }, { id }) => {
  const updates = defined(parse(schema, body));
  if (Object.keys(updates).length === 0) throw new ApiError('Nothing to change');
  const client = await db.updateCrmClient(id, updates);
  if (!client) throw notFound('Client');
  return { client };
});

export const DELETE = adminRoute<Params>('billing', async (_ctx, { id }) => {
  if (!(await db.deleteCrmClient(id))) throw notFound('Client');
  return { message: 'Client removed from CRM' };
});
