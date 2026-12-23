import { z } from 'zod';
import { CrmClient, db } from '@/lib/db';
import { money, requiredText, text } from '@/lib/api-schemas';
import { adminRoute, ApiError, parse } from '@/lib/nexdeploy/admin-route';

/** Spend and service counts come from the real orders and services of the matching account. */
async function withLiveFigures(clients: CrmClient[]): Promise<CrmClient[]> {
  const [users, orders, services] = await Promise.all([db.getUsers(), db.getOrders(), db.getServices()]);
  const idByEmail = new Map(users.map((u) => [u.email.toLowerCase(), u.id]));
  return clients.map((c) => {
    const userId = idByEmail.get(c.email.toLowerCase());
    const mine = (row: { userId: string }) => Boolean(userId) && row.userId === userId;
    return {
      ...c,
      totalSpendINR: orders.filter((o) => mine(o) && o.paymentStatus === 'paid').reduce((sum, o) => sum + o.grandTotal, 0),
      activeServicesCount: services.filter((s) => mine(s) && s.status === 'running').length,
    };
  });
}

export const GET = adminRoute('billing', async () => {
  const clients = await withLiveFigures(await db.getCrmClients());
  return { count: clients.length, clients };
});

const schema = z.object({
  name: requiredText(120),
  email: z.string().trim().toLowerCase().pipe(z.email()),
  phone: text(32).default(''),
  company: text(200).default(''),
  gstin: text(32).toUpperCase().default(''),
  city: text(120).default(''),
  state: text(120).default(''),
  stage: z.enum(['lead', 'contacted', 'proposal', 'active', 'vip', 'inactive']).default('lead'),
  leadSource: text(120).default('Added by staff'),
  dealValueINR: money.default(0),
  assignedRep: text(120).optional(),
  initialNote: text(2000).default(''),
});

export const POST = adminRoute('billing', async ({ body, session }) => {
  const { initialNote, assignedRep, ...input } = parse(schema, body);
  if ((await db.getCrmClients()).some((c) => c.email.toLowerCase() === input.email)) {
    throw new ApiError('A client with this email is already in the CRM', 409);
  }
  const client = await db.createCrmClient({ ...input, assignedRep: assignedRep || session.name });
  return { client: initialNote ? await db.addCrmNote(client.id, initialNote, session.name) : client };
});
