import { NextResponse } from 'next/server';
import { z } from 'zod';
import { addMonths, db, toDateOnly } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { money, months, requiredText, serviceAccessFields, text } from '@/lib/api-schemas';
import { adminRoute, ApiError, notFound, parse } from '@/lib/nexdeploy/admin-route';
import { createManualService } from '@/lib/service-lifecycle';
import { toAdminService, toCustomerService } from '@/lib/service-view';

export async function GET(request: Request) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;
    const all = await db.getServices();

    if (session.role === 'admin') {
      const userId = new URL(request.url).searchParams.get('userId');
      const services = all.filter((s) => !userId || s.userId === userId).map(toAdminService);
      return NextResponse.json({ success: true, count: services.length, services });
    }
    // Customers only ever see their own services.
    const services = all.filter((s) => s.userId === session.id).map(toCustomerService);
    return NextResponse.json({ success: true, count: services.length, services });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch services' }, { status: 500 });
  }
}

const createSchema = z.object({
  ...serviceAccessFields,
  userId: requiredText(80),
  planName: text(200).optional(),
  domain: requiredText(253),
  monthlyCost: money,
  durationMonths: months.default(1),
  vendorAssetId: text(80).optional(),
});

export const POST = adminRoute('server', async ({ body, session }) => {
  const input = parse(createSchema, body);
  const { userId, vendorAssetId, durationMonths, planName, ...rest } = input;
  const user = await db.getUserById(userId);
  if (!user) throw notFound('Customer');
  const asset = vendorAssetId ? await db.getResellerAssetById(vendorAssetId) : null;
  if (vendorAssetId && !asset) throw notFound('Vendor inventory item');
  if (asset && asset.status !== 'unallocated_stock') throw new ApiError('This vendor item is already assigned to a customer', 409);
  const plan = planName || asset?.serviceName;
  if (!plan) throw new ApiError('Choose a plan');

  const renewalDate = toDateOnly(addMonths(new Date(), durationMonths));
  const service = await createManualService({
    ...rest,
    planName: plan,
    user,
    asset: asset || undefined,
    ip: input.ip || asset?.serverIpOrHost || '',
    node: input.node || asset?.datacenterLocation || 'Mumbai BOM-1',
    renewalDate,
  });
  if (asset) {
    await db.updateResellerAsset(asset.id, {
      clientId: user.id,
      clientName: user.name,
      clientEmail: user.email,
      clientCompany: user.company || '',
      clientSellingPriceINR: input.monthlyCost,
      clientBillingCycle: 'monthly',
      clientDurationMonths: durationMonths,
      allocationDate: toDateOnly(new Date()),
      serviceExpiryDate: renewalDate,
      status: 'active',
      linkedServiceId: service.id,
    });
  }
  await db.addLog({
    type: 'server',
    action: 'Service Added by Admin',
    detail: `Added ${service.domain} (${service.ip || 'no address yet'}) for ${user.name}.`,
    actor: session.name,
  });
  return { service: toAdminService(service) };
});
