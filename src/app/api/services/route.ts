import { NextResponse } from 'next/server';
import { db, ServiceNode } from '@/lib/db';
import { requireSession, requireAdmin } from '@/lib/auth';

function sanitizeServiceForList(s: ServiceNode) {
  const {
    rootPassword,
    controlPanelUrl,
    controlPanelUser,
    controlPanelPassword,
    hasBackupAddon,
    backupDetails,
    ...safe
  } = s;
  return {
    ...safe,
    hasCredentials: Boolean(s.ip && s.rootPassword),
  };
}

export async function GET(request: Request) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    let services = await db.getServices();

    if (session.role === 'admin') {
      const { searchParams } = new URL(request.url);
      const userId = searchParams.get('userId');
      if (userId) {
        services = services.filter((s) => s.userId === userId);
      }
      // Admin list still redacts raw encrypted password strings; use dedicated credentials endpoint when viewing
      const adminSafe = services.map((s) => {
        const { rootPassword, controlPanelPassword, ...rest } = s;
        return {
          ...rest,
          hasCredentials: Boolean(s.ip && s.rootPassword),
        };
      });
      return NextResponse.json({ success: true, count: adminSafe.length, services: adminSafe });
    }

    // Strict IDOR protection: clients ONLY see services owned by session.id
    const clientServices = services
      .filter((s) => s.userId === session.id)
      .map(sanitizeServiceForList);

    return NextResponse.json({
      success: true,
      count: clientServices.length,
      services: clientServices,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch services' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const body = await request.json();
    const {
      userId,
      userName,
      planName,
      domain,
      ip,
      node = 'Mumbai BOM-1',
      monthlyCost = 399,
      vendorAssetId,
      durationMonths = 1,
      rootUser = 'root',
      rootPassword,
      sshPort = 22,
      loginInstructions,
      hasBackupAddon = false,
      backupDetails,
    } = body;

    if (!domain || !planName || !userId) {
      return NextResponse.json(
        { error: 'userId, planName, and domain are required' },
        { status: 400 }
      );
    }

    let linkedVendorAsset = null;
    if (vendorAssetId) {
      linkedVendorAsset = await db.getResellerAssetById(vendorAssetId);
      if (!linkedVendorAsset) {
        return NextResponse.json({ error: 'Selected vendor inventory item not found' }, { status: 404 });
      }
    }

    const targetUser = await db.getUserById(userId);
    const resolvedIp =
      ip ||
      linkedVendorAsset?.serverIpOrHost ||
      `103.182.${Math.floor(200 + Math.random() * 50)}.${Math.floor(10 + Math.random() * 240)}`;
    const months = Math.max(1, Number(durationMonths) || 12);
    const expDate = new Date();
    expDate.setMonth(expDate.getMonth() + months);
    const renewalDate = expDate.toISOString().split('T')[0];

    const newService = await db.createService({
      userId,
      userName: targetUser?.name || userName || 'Client',
      planName,
      domain,
      ip: resolvedIp,
      node,
      status: 'running',
      cpu: Math.floor(10 + Math.random() * 20),
      ram: Math.floor(25 + Math.random() * 30),
      storage: Math.floor(15 + Math.random() * 25),
      bandwidthGB: Math.floor(50 + Math.random() * 100),
      renewalDate,
      monthlyCost: Number(monthlyCost) || 399,
      vendorAssetId: linkedVendorAsset?.id,
      vendorName: linkedVendorAsset?.vendorName,
      vendorCostINR: linkedVendorAsset?.vendorCostINR,
      rootUser,
      rootPassword,
      sshPort: Number(sshPort) || 22,
      loginInstructions,
      hasBackupAddon: Boolean(hasBackupAddon),
      backupDetails,
    });

    if (linkedVendorAsset) {
      await db.updateResellerAsset(linkedVendorAsset.id, {
        clientId: userId,
        clientName: targetUser?.name || userName || 'Client',
        clientEmail: targetUser?.email || '',
        clientCompany: targetUser?.company || '',
        clientSellingPriceINR: Number(monthlyCost) || 399,
        clientBillingCycle: 'monthly',
        clientDurationMonths: months,
        allocationDate: new Date().toISOString().split('T')[0],
        serviceExpiryDate: renewalDate,
        status: 'active',
        linkedServiceId: newService.id,
      });
    }

    await db.addLog({
      type: 'server',
      action: 'Server Provisioned by Admin',
      detail: `Provisioned node ${newService.domain} (${newService.ip}) for client ${newService.userName}.`,
      actor: session.name,
    });

    const { rootPassword: _rp, controlPanelPassword: _cpp, ...safeService } = newService;
    return NextResponse.json({ success: true, service: safeService });
  } catch {
    return NextResponse.json({ error: 'Failed to provision service' }, { status: 500 });
  }
}
