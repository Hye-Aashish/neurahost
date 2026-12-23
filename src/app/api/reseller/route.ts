import { z } from 'zod';
import { addMonths, computeResellerAnalytics, db, ResellerAsset, ServiceNode, toDateOnly } from '@/lib/db';
import {
  dateOnly, defined, host, money, months, optionalDate, optionalEmail, requiredText, serviceAccessFields, text,
} from '@/lib/api-schemas';
import { adminRoute, ApiError, notFound, parse } from '@/lib/nexdeploy/admin-route';
import { createManualService, statusFields } from '@/lib/service-lifecycle';
import { toAdminService } from '@/lib/service-view';

export const GET = adminRoute('billing', async () => {
  const [assets, services] = await Promise.all([db.getResellerAssets(), db.getServices()]);
  const { vendorBreakdown, customerProfitability, ...summary } = computeResellerAnalytics(assets, services);
  return { assets, summary, vendorBreakdown, customerProfitability };
});

const today = () => toDateOnly(new Date());

const assetFields = {
  serviceName: requiredText(200),
  category: z.enum(['dedicated', 'vps', 'cloud', 'ip_subnet', 'license', 'storage']).default('dedicated'),
  vendorName: requiredText(200),
  vendorOrderId: text(120).default(''),
  vendorCostINR: money,
  vendorBillingCycle: z.enum(['monthly', 'quarterly', 'annual', 'one-time']).default('monthly'),
  vendorPurchaseDate: optionalDate,
  vendorRenewalDate: optionalDate,
  serverIpOrHost: host.default(''),
  datacenterLocation: text(200).default(''),
  specs: z
    .object({
      cpu: text(120).optional(),
      ram: text(120).optional(),
      storage: text(120).optional(),
      bandwidth: text(120).optional(),
      os: text(120).optional(),
    })
    .default({}),
  autoRenew: z.boolean().default(false),
  notes: text(2000).default(''),
};

const assignSchema = z.object({
  userId: text(80).optional(),
  clientId: text(80).optional(),
  clientName: text(120).default(''),
  clientEmail: optionalEmail,
  clientCompany: text(200).optional(),
  clientSellingPriceINR: money,
  clientBillingCycle: z.enum(['monthly', 'quarterly', 'semi-annual', 'annual']).default('monthly'),
  clientDurationMonths: months.default(1),
  allocationDate: optionalDate,
  serviceExpiryDate: optionalDate,
  provisionCustomerService: z.boolean().default(true),
  domain: text(253).optional(),
  node: serviceAccessFields.node,
  rootUser: serviceAccessFields.rootUser,
  rootPassword: serviceAccessFields.rootPassword,
  sshPort: serviceAccessFields.sshPort,
  hasBackupAddon: serviceAccessFields.hasBackupAddon,
  autoRenew: z.boolean().optional(),
  notes: text(2000).optional(),
});
type Assignment = z.infer<typeof assignSchema>;

async function resolveCustomer(input: Assignment) {
  const user = input.userId ? await db.getUserById(input.userId) : undefined;
  if (input.userId && !user) throw notFound('Customer');
  if (!user && !input.clientName) throw new ApiError('Choose a customer');
  if (input.clientSellingPriceINR <= 0) throw new ApiError("Enter the customer's monthly price");
  return user;
}

async function assignAsset(asset: ResellerAsset, input: Assignment, actor: string) {
  const user = await resolveCustomer(input);
  const allocationDate = input.allocationDate || today();
  const serviceExpiryDate =
    input.serviceExpiryDate || toDateOnly(addMonths(new Date(allocationDate), input.clientDurationMonths));
  let service: ServiceNode | undefined;
  if (user && input.provisionCustomerService) {
    service = await createManualService({
      user,
      asset,
      planName: asset.serviceName,
      domain: input.domain || asset.serverIpOrHost || asset.id.toLowerCase(),
      ip: asset.serverIpOrHost,
      node: input.node || asset.datacenterLocation || 'Mumbai BOM-1',
      monthlyCost: input.clientSellingPriceINR,
      renewalDate: serviceExpiryDate,
      rootUser: input.rootUser || 'root',
      rootPassword: input.rootPassword,
      sshPort: input.sshPort,
      hasBackupAddon: input.hasBackupAddon,
    });
  }
  const updated = await db.updateResellerAsset(asset.id, {
    clientId: user?.id || input.clientId,
    clientName: user?.name || input.clientName,
    clientEmail: user?.email || input.clientEmail || '',
    clientCompany: user?.company || input.clientCompany || '',
    clientSellingPriceINR: input.clientSellingPriceINR,
    clientBillingCycle: input.clientBillingCycle,
    clientDurationMonths: input.clientDurationMonths,
    allocationDate,
    serviceExpiryDate,
    status: 'active',
    linkedServiceId: service?.id,
    ...defined({ autoRenew: input.autoRenew, notes: input.notes }),
  });
  await db.addLog({
    type: 'system',
    action: 'Vendor Inventory Assigned to Customer',
    detail: `Assigned ${asset.serviceName} (${asset.vendorName}, cost ₹${asset.vendorCostINR}) to ${updated?.clientName} at ₹${input.clientSellingPriceINR}/mo.`,
    actor,
  });
  return { asset: updated, service: service ? toAdminService(service) : null };
}

export const POST = adminRoute('billing', async ({ body, session }) => {
  const input = parse(z.object({ ...assetFields, saveToStockOnly: z.boolean().default(false) }), body);
  const { saveToStockOnly, vendorPurchaseDate = today(), vendorRenewalDate, ...asset } = input;
  const assignment = saveToStockOnly ? null : parse(assignSchema, body);
  // Checked before anything is stored, so a mistake does not leave a half-finished record.
  if (assignment) await resolveCustomer(assignment);

  const created = await db.createResellerAsset({
    ...asset,
    vendorPurchaseDate,
    vendorRenewalDate: vendorRenewalDate || toDateOnly(addMonths(new Date(vendorPurchaseDate), 1)),
    clientName: 'Unallocated Inventory',
    clientEmail: '',
    clientCompany: '',
    clientSellingPriceINR: 0,
    clientBillingCycle: 'monthly',
    clientDurationMonths: 0,
    allocationDate: '',
    serviceExpiryDate: '',
    status: 'unallocated_stock',
  });
  return assignment ? assignAsset(created, assignment, session.name) : { asset: created, service: null };
});

const updateSchema = z.object({
  serviceName: requiredText(200).optional(),
  vendorCostINR: money.optional(),
  vendorRenewalDate: optionalDate,
  serverIpOrHost: host.optional(),
  datacenterLocation: text(200).optional(),
  clientSellingPriceINR: money.optional(),
  serviceExpiryDate: dateOnly.optional(),
  status: z.enum(['active', 'suspended', 'cancelled']).optional(),
  autoRenew: z.boolean().optional(),
  notes: text(2000).optional(),
});

const SERVICE_STATUS = { active: 'running', suspended: 'suspended', cancelled: 'cancelled' } as const;

/** Applies the same change to the customer's service that this item was assigned to. */
async function syncLinkedService(asset: ResellerAsset, status?: ServiceNode['status'], reason?: string) {
  const service = asset.linkedServiceId ? await db.getServiceById(asset.linkedServiceId) : undefined;
  if (!service) return;
  // Reactivating must not present a server that is still being set up as live.
  const next = status && status !== service.status && !(service.status === 'provisioning' && status === 'running') ? status : undefined;
  await db.updateService(service.id, {
    renewalDate: asset.serviceExpiryDate || service.renewalDate,
    monthlyCost: asset.clientSellingPriceINR || service.monthlyCost,
    vendorCostINR: asset.vendorCostINR,
    ...(next ? statusFields(next, reason) : {}),
  });
}

export const PATCH = adminRoute('billing', async ({ body, session }) => {
  const asset = await db.getResellerAssetById(String(body.id || ''));
  if (!asset) throw notFound('Vendor asset');
  const inStock = asset.status === 'unallocated_stock';
  const reason = parse(text(200).optional(), body.reason);
  const log = (action: string, detail: string) =>
    db.addLog({ type: 'system', action, detail: `${asset.serviceName} (${asset.id}): ${detail}`, actor: session.name });

  switch (body.action) {
    case 'assign':
      if (!inStock) throw new ApiError('This item is already assigned. Release it to stock first.', 409);
      return assignAsset(asset, parse(assignSchema, body), session.name);

    case 'renew': {
      const updated = await db.renewResellerAsset(asset.id, parse(months, body.months));
      if (updated) await syncLinkedService(updated, inStock ? undefined : 'running');
      return { asset: updated };
    }
    case 'suspend':
    case 'cancel':
    case 'reactivate': {
      if (inStock) throw new ApiError('This item is in stock and has no customer', 409);
      const status = ({ suspend: 'suspended', cancel: 'cancelled', reactivate: 'active' } as const)[body.action as 'suspend'];
      const updated = await db.updateResellerAsset(asset.id, { status });
      if (updated) await syncLinkedService(updated, SERVICE_STATUS[status], reason);
      await log(`Vendor Service ${body.action}`, `now ${status}.${reason ? ` Reason: ${reason}` : ''}`);
      return { asset: updated };
    }
    case 'release': {
      if (inStock) throw new ApiError('This item is already in stock', 409);
      if (asset.linkedServiceId) {
        await db.updateService(asset.linkedServiceId, {
          ...statusFields('cancelled', reason || 'Service ended'),
          vendorAssetId: undefined,
        });
      }
      return { asset: await db.releaseResellerAsset(asset.id) };
    }
    case 'toggle_autorenew':
      return { asset: await db.updateResellerAsset(asset.id, { autoRenew: !asset.autoRenew }) };
    case undefined: {
      const updates = defined(parse(updateSchema, body.updates));
      if (Object.keys(updates).length === 0) throw new ApiError('Nothing to change');
      if (inStock) {
        delete updates.status;
        delete updates.clientSellingPriceINR;
        delete updates.serviceExpiryDate;
      }
      const updated = await db.updateResellerAsset(asset.id, updates);
      if (updated) await syncLinkedService(updated, updates.status && SERVICE_STATUS[updates.status], reason);
      const note = parse(text(500).optional(), body.note);
      await log('Vendor Service Updated', `changed ${Object.keys(updates).join(', ')}.${note ? ` Note: ${note}` : ''}`);
      return { asset: updated };
    }
    default:
      throw new ApiError('Unknown action');
  }
});

export const DELETE = adminRoute('billing', async ({ query }) => {
  const asset = await db.getResellerAssetById(query.get('id') || '');
  if (!asset) throw notFound('Vendor asset');
  const service = asset.linkedServiceId ? await db.getServiceById(asset.linkedServiceId) : undefined;
  if (service && service.status !== 'cancelled') {
    throw new ApiError(`A customer still uses this as ${service.domain}. Release it to stock first.`, 409);
  }
  await db.deleteResellerAsset(asset.id);
  return {};
});
