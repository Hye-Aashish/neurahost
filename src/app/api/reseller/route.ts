import { NextRequest, NextResponse } from 'next/server';
import { db, computeResellerAnalytics, ServiceNode } from '@/lib/db';
import { requireAdmin } from '@/lib/auth';

const VALID_NODES: ServiceNode['node'][] = [
  'Mumbai BOM-1',
  'Bengaluru BLR-1',
  'Delhi DEL-1',
  'Hyderabad HYD-1',
];

function mapDatacenterToNode(dc?: string): ServiceNode['node'] {
  const lower = (dc || '').toLowerCase();
  if (lower.includes('bengaluru') || lower.includes('blr')) return 'Bengaluru BLR-1';
  if (lower.includes('delhi') || lower.includes('del') || lower.includes('manesar')) return 'Delhi DEL-1';
  if (lower.includes('hyderabad') || lower.includes('hyd')) return 'Hyderabad HYD-1';
  return 'Mumbai BOM-1';
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const [assets, services] = await Promise.all([db.getResellerAssets(), db.getServices()]);
    const analytics = computeResellerAnalytics(assets, services);

    return NextResponse.json({
      success: true,
      assets,
      summary: {
        totalAssets: analytics.totalAssets,
        allocatedCount: analytics.allocatedCount,
        totalCostMonthly: analytics.totalCostMonthly,
        allocatedCostMonthly: analytics.allocatedCostMonthly,
        stockHoldingCostMonthly: analytics.stockHoldingCostMonthly,
        totalRevenueMonthly: analytics.totalRevenueMonthly,
        allocatedProfitMonthly: analytics.allocatedProfitMonthly,
        netProfitMonthly: analytics.netProfitMonthly,
        marginPercent: analytics.marginPercent,
        expiringSoonCount: analytics.expiringSoonCount,
        unallocatedCount: analytics.unallocatedCount,
      },
      vendorBreakdown: analytics.vendorBreakdown,
      customerProfitability: analytics.customerProfitability,
    });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to fetch reseller assets' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const body = await req.json();

    if (!body.serviceName || !body.vendorName || body.vendorCostINR === undefined) {
      return NextResponse.json(
        { success: false, error: 'Service name, vendor name, and vendor cost are required' },
        { status: 400 }
      );
    }

    const saveAsStock = Boolean(body.saveToStockOnly) || !body.clientName || body.clientName.trim() === 'Unallocated Inventory';
    const allocationDate = body.allocationDate || new Date().toISOString().split('T')[0];
    let expiryDate = body.serviceExpiryDate;
    if (!saveAsStock && !expiryDate && body.clientDurationMonths) {
      const d = new Date(allocationDate);
      d.setMonth(d.getMonth() + Number(body.clientDurationMonths));
      expiryDate = d.toISOString().split('T')[0];
    }
    const vendorRenewalDate = body.vendorRenewalDate || expiryDate || (() => {
      const d = new Date(body.vendorPurchaseDate || allocationDate);
      d.setMonth(d.getMonth() + 1);
      return d.toISOString().split('T')[0];
    })();

    const newAsset = await db.createResellerAsset({
      serviceName: body.serviceName.trim(),
      category: body.category || 'dedicated',
      vendorName: body.vendorName.trim(),
      vendorOrderId: body.vendorOrderId?.trim() || `VND-ORD-${Date.now().toString().slice(-6)}`,
      vendorCostINR: Number(body.vendorCostINR) || 0,
      vendorBillingCycle: body.vendorBillingCycle || 'monthly',
      vendorPurchaseDate: body.vendorPurchaseDate || allocationDate,
      vendorRenewalDate,
      serverIpOrHost: body.serverIpOrHost?.trim() || '',
      datacenterLocation: body.datacenterLocation?.trim() || 'Falkenstein (FSN1), Germany',
      specs: {
        cpu: body.specs?.cpu || '8 Cores',
        ram: body.specs?.ram || '32 GB DDR4',
        storage: body.specs?.storage || '1 TB NVMe',
        bandwidth: body.specs?.bandwidth || '1 Gbps Unmetered',
        os: body.specs?.os || 'Ubuntu 22.04 LTS',
      },
      clientId: saveAsStock ? undefined : body.clientId || undefined,
      clientName: saveAsStock ? 'Unallocated Inventory' : body.clientName.trim(),
      clientEmail: saveAsStock ? '' : body.clientEmail?.trim() || '',
      clientCompany: saveAsStock ? '' : body.clientCompany?.trim() || '',
      clientSellingPriceINR: saveAsStock ? 0 : Number(body.clientSellingPriceINR) || 0,
      clientBillingCycle: body.clientBillingCycle || 'monthly',
      clientDurationMonths: saveAsStock ? 0 : Number(body.clientDurationMonths) || 1,
      allocationDate: saveAsStock ? '' : allocationDate,
      serviceExpiryDate: saveAsStock ? '' : expiryDate || vendorRenewalDate,
      status: saveAsStock ? 'unallocated_stock' : 'active',
      autoRenew: Boolean(body.autoRenew),
      notes: body.notes?.trim() || '',
    });

    // If assigned to a registered Portal User (userId) and provisioning requested, create synced ServiceNode
    let provisionedService: ServiceNode | null = null;
    if (!saveAsStock && body.provisionCustomerService !== false && body.userId) {
      const targetUser = await db.getUserById(body.userId);
      if (targetUser) {
        const chosenNode = VALID_NODES.includes(body.node) ? body.node : mapDatacenterToNode(newAsset.datacenterLocation);
        const srv = await db.createService({
          userId: targetUser.id,
          userName: targetUser.name,
          planName: `${newAsset.serviceName} (${newAsset.vendorName})`,
          domain: body.domain?.trim() || newAsset.serverIpOrHost || `${newAsset.id.toLowerCase()}.neurahost.in`,
          ip: newAsset.serverIpOrHost || `103.182.${Math.floor(200 + Math.random() * 50)}.${Math.floor(10 + Math.random() * 240)}`,
          node: chosenNode,
          status: 'running',
          cpu: 18,
          ram: 32,
          storage: 24,
          bandwidthGB: 100,
          renewalDate: newAsset.serviceExpiryDate || vendorRenewalDate,
          monthlyCost: Number(body.clientSellingPriceINR) || Number(newAsset.vendorCostINR) || 999,
          vendorAssetId: newAsset.id,
          vendorName: newAsset.vendorName,
          vendorCostINR: newAsset.vendorCostINR,
          rootUser: body.rootUser?.trim() || 'root',
          rootPassword: body.rootPassword || '',
          sshPort: Number(body.sshPort) || 22,
          hasBackupAddon: Boolean(body.hasBackupAddon),
        });
        await db.updateResellerAsset(newAsset.id, { linkedServiceId: srv.id });
        newAsset.linkedServiceId = srv.id;
        provisionedService = srv;
        await db.addLog({
          type: 'server',
          action: 'Vendor Service Provisioned to Customer',
          detail: `Vendor asset ${newAsset.id} (${newAsset.vendorName}) assigned & provisioned for ${targetUser.name} as ${srv.domain}.`,
          actor: session.name,
        });
      }
    }

    return NextResponse.json({ success: true, asset: newAsset, service: provisionedService });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to create reseller asset' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const body = await req.json();
    const { id, action } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Asset ID is required' }, { status: 400 });
    }

    if (action === 'assign') {
      const existing = await db.getResellerAssetById(id);
      if (!existing) {
        return NextResponse.json({ success: false, error: 'Vendor asset not found' }, { status: 404 });
      }

      const targetUser = body.userId ? await db.getUserById(body.userId) : null;
      const clientName = (targetUser?.name || body.clientName || '').trim();
      if (!clientName) {
        return NextResponse.json({ success: false, error: 'Target customer is required' }, { status: 400 });
      }

      const durationMonths = Math.max(1, Number(body.clientDurationMonths) || 1);
      const allocationDate = body.allocationDate || new Date().toISOString().split('T')[0];
      let expiryDate = body.serviceExpiryDate;
      if (!expiryDate) {
        const d = new Date(allocationDate);
        d.setMonth(d.getMonth() + durationMonths);
        expiryDate = d.toISOString().split('T')[0];
      }
      const sellingPrice = Number(body.clientSellingPriceINR) || existing.clientSellingPriceINR || existing.vendorCostINR;

      let linkedServiceId = existing.linkedServiceId;
      let provisionedService: ServiceNode | null = null;

      if (body.provisionCustomerService !== false && targetUser) {
        const chosenNode = VALID_NODES.includes(body.node) ? body.node : mapDatacenterToNode(existing.datacenterLocation);
        if (linkedServiceId) {
          provisionedService = await db.updateService(linkedServiceId, {
            domain: body.domain?.trim() || existing.serverIpOrHost || `${existing.id.toLowerCase()}.neurahost.in`,
            monthlyCost: sellingPrice,
            renewalDate: expiryDate,
            status: 'running',
            vendorAssetId: existing.id,
            vendorName: existing.vendorName,
            vendorCostINR: existing.vendorCostINR,
          });
        } else {
          provisionedService = await db.createService({
            userId: targetUser.id,
            userName: targetUser.name,
            planName: `${existing.serviceName} (${existing.vendorName})`,
            domain: body.domain?.trim() || existing.serverIpOrHost || `${existing.id.toLowerCase()}.neurahost.in`,
            ip: existing.serverIpOrHost || `103.182.${Math.floor(200 + Math.random() * 50)}.${Math.floor(10 + Math.random() * 240)}`,
            node: chosenNode,
            status: 'running',
            cpu: 18,
            ram: 32,
            storage: 24,
            bandwidthGB: 100,
            renewalDate: expiryDate,
            monthlyCost: sellingPrice,
            vendorAssetId: existing.id,
            vendorName: existing.vendorName,
            vendorCostINR: existing.vendorCostINR,
            rootUser: body.rootUser?.trim() || 'root',
            rootPassword: body.rootPassword || '',
            sshPort: Number(body.sshPort) || 22,
            hasBackupAddon: Boolean(body.hasBackupAddon),
          });
          linkedServiceId = provisionedService.id;
        }
      }

      const updated = await db.updateResellerAsset(id, {
        clientId: targetUser?.id || body.clientId || existing.clientId,
        clientName,
        clientEmail: targetUser?.email || body.clientEmail?.trim() || '',
        clientCompany: targetUser?.company || body.clientCompany?.trim() || '',
        clientSellingPriceINR: sellingPrice,
        clientBillingCycle: body.clientBillingCycle || 'monthly',
        clientDurationMonths: durationMonths,
        allocationDate,
        serviceExpiryDate: expiryDate,
        status: 'active',
        autoRenew: body.autoRenew !== undefined ? Boolean(body.autoRenew) : existing.autoRenew,
        linkedServiceId,
        notes: body.notes?.trim() !== undefined ? body.notes.trim() : existing.notes,
      });

      await db.addLog({
        type: 'system',
        action: 'Vendor Inventory Assigned to Customer',
        detail: `Assigned saved vendor asset ${existing.serviceName} (${existing.vendorName}, Cost ₹${existing.vendorCostINR}) to ${clientName} at ₹${sellingPrice}/mo.`,
        actor: session.name,
      });

      return NextResponse.json({ success: true, asset: updated, service: provisionedService });
    }

    if (action === 'renew') {
      const months = Number(body.months) || 1;
      const updated = await db.renewResellerAsset(id, months);
      if (updated?.linkedServiceId) {
        await db.updateService(updated.linkedServiceId, {
          renewalDate: updated.serviceExpiryDate,
          status: 'running',
          suspensionReason: '',
          suspendedAt: '',
        });
      }
      return NextResponse.json({ success: true, asset: updated });
    }

    if (action === 'suspend' || action === 'cancel' || action === 'reactivate') {
      const existing = await db.getResellerAssetById(id);
      if (!existing) return NextResponse.json({ success: false, error: 'Asset not found' }, { status: 404 });
      const targetStatus =
        action === 'suspend' ? 'suspended' : action === 'cancel' ? 'cancelled' : 'active';
      const updated = await db.updateResellerAsset(id, { status: targetStatus });
      if (existing.linkedServiceId) {
        await db.updateService(existing.linkedServiceId, {
          status: action === 'suspend' ? 'suspended' : action === 'cancel' ? 'cancelled' : 'running',
          ...(action === 'suspend' ? { suspensionReason: body.reason || 'Suspended from Vendor Hub' } : {}),
          ...(action === 'cancel' ? { cancellationReason: body.reason || 'Cancelled from Vendor Hub' } : {}),
          ...(action === 'reactivate' ? { suspensionReason: '', suspendedAt: '', cancelledAt: '', cancellationReason: '' } : {}),
        });
      }
      return NextResponse.json({ success: true, asset: updated });
    }

    if (action === 'release') {
      const existing = await db.getResellerAssetById(id);
      if (existing?.linkedServiceId) {
        await db.updateService(existing.linkedServiceId, {
          status: 'cancelled',
          cancellationReason: 'Vendor inventory released back to stock pool',
        });
      }
      const updated = await db.releaseResellerAsset(id);
      return NextResponse.json({ success: true, asset: updated });
    }

    if (action === 'toggle_autorenew') {
      const asset = await db.getResellerAssetById(id);
      if (!asset) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
      const updated = await db.updateResellerAsset(id, { autoRenew: !asset.autoRenew });
      return NextResponse.json({ success: true, asset: updated });
    }

    const updated = await db.updateResellerAsset(id, body.updates || {});
    return NextResponse.json({ success: true, asset: updated });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to update reseller asset' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireAdmin(req);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ success: false, error: 'Asset ID is required' }, { status: 400 });
    }

    const success = await db.deleteResellerAsset(id);
    return NextResponse.json({ success });
  } catch {
    return NextResponse.json({ success: false, error: 'Failed to delete reseller asset' }, { status: 500 });
  }
}
