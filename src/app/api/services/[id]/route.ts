import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db, nextRenewalDate, ServiceNode } from '@/lib/db';
import { requireSession } from '@/lib/auth';
import { defined, money, months, optionalDate, requiredText, serviceAccessFields, text } from '@/lib/api-schemas';
import { adminRoute, ApiError, notFound, parse } from '@/lib/nexdeploy/admin-route';
import { afterServiceChange, statusFields } from '@/lib/service-lifecycle';
import { toAdminService, toCustomerService } from '@/lib/service-view';

type Params = { id: string };

export async function GET(request: Request, { params }: { params: Params }) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;
    const service = await db.getServiceById(params.id);
    if (!service) return NextResponse.json({ error: 'Service not found' }, { status: 404 });
    if (session.role !== 'admin' && service.userId !== session.id) {
      return NextResponse.json({ error: 'Forbidden: Access to this service is restricted to its owner' }, { status: 403 });
    }
    return NextResponse.json({
      success: true,
      service: session.role === 'admin' ? toAdminService(service) : toCustomerService(service),
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch service' }, { status: 500 });
  }
}

const patchSchema = z.object({
  ...serviceAccessFields,
  action: z.enum(['suspend', 'unsuspend', 'reactivate', 'cancel', 'renew']).optional(),
  reason: text(200).optional(),
  note: text(500).optional(),
  extendMonths: months.optional(),
  reactivate: z.boolean().default(true),
  status: z.enum(['running', 'restarting', 'stopped', 'provisioning', 'suspended', 'cancelled']).optional(),
  renewalDate: optionalDate,
  monthlyCost: money.optional(),
  planName: requiredText(200).optional(),
  domain: requiredText(253).optional(),
});

const ACTION_STATUS = { suspend: 'suspended', cancel: 'cancelled', unsuspend: 'running', reactivate: 'running' } as const;

/** Staff changes. Customers pay for an extension through POST /api/services/[id]/renew. */
export const PATCH = adminRoute<Params>('server', async ({ body, session }, { id }) => {
  const service = await db.getServiceById(id);
  if (!service) throw notFound('Service');
  const { action, reason, note, extendMonths, reactivate, status, renewalDate, ...fields } = parse(patchSchema, body);

  const updates: Partial<ServiceNode> = defined(fields);
  let newStatus: ServiceNode['status'] | undefined = status;
  if (action === 'renew') {
    if (!renewalDate && !extendMonths) throw new ApiError('Enter the number of months or a new renewal date');
    updates.renewalDate = renewalDate || nextRenewalDate(service.renewalDate, extendMonths as number);
    // A service that is still being set up has not become live because it was extended.
    newStatus = reactivate && service.status !== 'provisioning' ? 'running' : undefined;
  } else {
    if (renewalDate) updates.renewalDate = renewalDate;
    if (action) newStatus = ACTION_STATUS[action];
  }
  if (newStatus && newStatus !== service.status) Object.assign(updates, statusFields(newStatus, reason));
  if (Object.keys(updates).length === 0) throw new ApiError('Nothing to change');

  const updated = await db.updateService(id, updates);
  if (!updated) throw notFound('Service');
  await afterServiceChange(service, updated);
  const secret = ['rootPassword', 'controlPanelPassword'];
  const changes = Object.keys(fields)
    .filter((k) => (updates as any)[k] !== undefined && (secret.includes(k) || (updates as any)[k] !== (service as any)[k]))
    .concat(updates.renewalDate && updates.renewalDate !== service.renewalDate ? [`renewal date ${updates.renewalDate}`] : [])
    .concat(updated.status !== service.status ? [`status ${updated.status}`] : []);
  await db.addLog({
    type: 'server',
    action: action ? `Service ${action}` : 'Service Updated',
    detail: `${updated.domain}: ${changes.join(', ') || 'no difference'}.${reason ? ` Reason: ${reason}` : ''}${note ? ` Note: ${note}` : ''}`,
    actor: session.name,
  });
  return { message: 'Service updated successfully', service: toAdminService(updated) };
});

export const DELETE = adminRoute<Params>('server', async ({ session }, { id }) => {
  const service = await db.getServiceById(id);
  if (!service || !(await db.deleteService(id))) throw notFound('Service');
  // The vendor's server still exists, so it goes back to stock.
  if (service.vendorAssetId && (await db.getResellerAssetById(service.vendorAssetId))?.linkedServiceId === id) {
    await db.releaseResellerAsset(service.vendorAssetId);
  }
  await db.completeOrderIfProvisioned(service.orderId);
  await db.addLog({ type: 'server', action: 'Service Deleted', detail: `${service.domain} (${id}) was deleted.`, actor: session.name });
  return { message: 'Service deleted' };
});
