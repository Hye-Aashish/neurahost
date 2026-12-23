import { z } from 'zod';
import { db } from '@/lib/db';
import { dateOnly, defined, host, text } from '@/lib/api-schemas';
import { adminRoute, ApiError, notFound, parse } from '@/lib/nexdeploy/admin-route';

type Params = { id: string };

const schema = z.object({
  /** An empty string takes the domain back from the customer. */
  userId: text(80).optional(),
  status: z.enum(['active', 'pending', 'expired', 'suspended']).optional(),
  registrationDate: dateOnly.optional(),
  expiryDate: dateOnly.optional(),
  autoRenew: z.boolean().optional(),
  whoisPrivacy: z.boolean().optional(),
  nameservers: z.array(host).max(8).transform((list) => list.filter(Boolean)).optional(),
});

export const PATCH = adminRoute<Params>('server', async ({ body }, { id }) => {
  const { userId, ...fields } = parse(schema, body);
  const user = userId ? await db.getUserById(userId) : undefined;
  if (userId && !user) throw notFound('Customer');
  const updates = {
    ...defined(fields),
    ...(userId === undefined ? {} : { userId, userName: user?.name || 'Unallocated' }),
  };
  if (Object.keys(updates).length === 0) throw new ApiError('Nothing to change');
  const domain = await db.updateDomain(id, updates);
  if (!domain) throw notFound('Domain');
  return { domain };
});

export const DELETE = adminRoute<Params>('server', async (_ctx, { id }) => {
  if (!(await db.deleteDomain(id))) throw notFound('Domain');
  return { message: 'Domain record deleted' };
});
