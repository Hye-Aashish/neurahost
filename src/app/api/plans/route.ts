import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db } from '@/lib/db';
import { defined, money, requiredText, slugify, text } from '@/lib/api-schemas';
import { adminRoute, ApiError, notFound, parse } from '@/lib/nexdeploy/admin-route';

export async function GET() {
  try {
    const plans = await db.getPlans();
    return NextResponse.json({ success: true, count: plans.length, plans });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch plans' }, { status: 500 });
  }
}

const features = z.array(text(300)).max(50).transform((list) => list.filter(Boolean));
const planFields = {
  name: requiredText(200),
  category: requiredText(80),
  serviceType: z.enum(['hosting', 'other_service', 'addon', 'license', 'domain', 'security']),
  billingInterval: z.enum(['monthly', 'annual', 'one-time']),
  priceMonthly: money,
  priceAnnualMonthly: money,
  cores: text(120),
  ram: text(120),
  storage: text(120),
  bandwidth: text(120),
  features,
  suitableFor: text(300),
  badge: text(60),
  isActive: z.boolean(),
  order: z.coerce.number().int().min(0),
};
const createSchema = z.object({
  ...planFields,
  category: planFields.category.default('shared'),
  serviceType: planFields.serviceType.default('hosting'),
  billingInterval: planFields.billingInterval.default('monthly'),
  cores: planFields.cores.default(''),
  ram: planFields.ram.default(''),
  storage: planFields.storage.default(''),
  bandwidth: planFields.bandwidth.default(''),
  features: features.default([]),
  suitableFor: planFields.suitableFor.default(''),
  badge: planFields.badge.default(''),
  isActive: planFields.isActive.default(true),
  order: planFields.order.optional(),
});

export const POST = adminRoute('billing', async ({ body }) => {
  const input = parse(createSchema, body);
  const id = `${slugify(input.name) || 'plan'}-${Date.now().toString(36).slice(-5)}`;
  return { message: 'New service created and published to catalog', plan: await db.createPlan({ ...input, id }) };
});

export const PATCH = adminRoute('billing', async ({ body }) => {
  const updates = defined(parse(z.object(planFields).partial(), body));
  if (Object.keys(updates).length === 0) throw new ApiError('Nothing to change');
  const plan = await db.updatePlan(String(body.id || ''), updates);
  if (!plan) throw notFound('Plan');
  return { plan };
});

export const DELETE = adminRoute('billing', async ({ query }) => {
  if (!(await db.deletePlan(query.get('id') || ''))) throw notFound('Plan');
  return { message: 'Plan removed from catalog' };
});
