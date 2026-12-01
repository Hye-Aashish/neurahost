import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireSession, requireAdmin } from '@/lib/auth';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const service = await db.getServiceById(params.id);
    if (!service) {
      return NextResponse.json({ error: 'Service not found' }, { status: 404 });
    }

    if (session.role !== 'admin' && service.userId !== session.id) {
      return NextResponse.json(
        { error: 'Forbidden: Access to this service is restricted to its owner' },
        { status: 403 }
      );
    }

    if (session.role === 'admin') {
      const { rootPassword, controlPanelPassword, ...adminView } = service;
      return NextResponse.json({
        success: true,
        service: { ...adminView, hasCredentials: Boolean(service.ip && service.rootPassword) },
      });
    }

    // Customer response excludes controlPanel fields and raw password (use /credentials endpoint)
    const {
      rootPassword,
      controlPanelUrl,
      controlPanelUser,
      controlPanelPassword,
      hasBackupAddon,
      backupDetails,
      ...customerSafe
    } = service;

    return NextResponse.json({
      success: true,
      service: {
        ...customerSafe,
        hasCredentials: Boolean(service.ip && service.rootPassword),
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch service' }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    // Only Admins may directly mutate server config, power status, credentials, or overrides.
    // Customers must use POST /api/services/[id]/renew for paid renewals.
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const service = await db.getServiceById(params.id);
    if (!service) {
      return NextResponse.json({ error: 'Service not found' }, { status: 404 });
    }

    const body = await request.json();
    const {
      id: _id,
      userId: _uid,
      action,
      reason,
      extendMonths,
      reactivate,
      ...rawUpdates
    } = body;

    const ALLOWED_STATUSES = ['running', 'restarting', 'stopped', 'provisioning', 'suspended', 'cancelled'] as const;
    const updates: Record<string, any> = { ...rawUpdates };
    let auditAction = '';
    let auditDetail = '';

    if (updates.status !== undefined && !ALLOWED_STATUSES.includes(updates.status)) {
      return NextResponse.json(
        { error: `Invalid service status. Allowed values: ${ALLOWED_STATUSES.join(', ')}` },
        { status: 400 }
      );
    }

    if (action === 'suspend') {
      const cleanReason = typeof reason === 'string' && reason.trim()
        ? reason.trim().slice(0, 200)
        : 'Suspended by Administrator';
      updates.status = 'suspended';
      updates.suspendedAt = new Date().toISOString();
      updates.suspensionReason = cleanReason;
      auditAction = 'Service Suspended';
      auditDetail = `Service ${service.domain} suspended by Admin. Reason: ${cleanReason}.`;
    } else if (action === 'unsuspend' || action === 'reactivate') {
      updates.status = 'running';
      updates.suspensionReason = '';
      updates.suspendedAt = '';
      updates.cancelledAt = '';
      updates.cancellationReason = '';
      auditAction = 'Service Reactivated';
      auditDetail = `Service ${service.domain} reactivated to running state by Admin.`;
    } else if (action === 'cancel') {
      const cleanReason = typeof reason === 'string' && reason.trim()
        ? reason.trim().slice(0, 200)
        : 'Cancelled by Administrator';
      updates.status = 'cancelled';
      updates.cancelledAt = new Date().toISOString();
      updates.cancellationReason = cleanReason;
      auditAction = 'Service Cancelled';
      auditDetail = `Service ${service.domain} marked cancelled by Admin. Reason: ${cleanReason}.`;
    } else if (action === 'renew') {
      let nextRenewalDate = typeof rawUpdates.renewalDate === 'string' ? rawUpdates.renewalDate.trim() : '';
      const monthsNum = Number(extendMonths);

      if (!nextRenewalDate) {
        if (!Number.isInteger(monthsNum) || monthsNum < 1 || monthsNum > 60) {
          return NextResponse.json(
            { error: 'Provide either extendMonths (1-60) or an explicit renewalDate (YYYY-MM-DD).' },
            { status: 400 }
          );
        }
        const parsedExisting = service.renewalDate ? new Date(service.renewalDate).getTime() : 0;
        const baseTime = !isNaN(parsedExisting) && parsedExisting > Date.now() ? parsedExisting : Date.now();
        const nextDt = new Date(baseTime);
        nextDt.setMonth(nextDt.getMonth() + monthsNum);
        nextRenewalDate = nextDt.toISOString().split('T')[0];
      }

      updates.renewalDate = nextRenewalDate;
      if (reactivate !== false) {
        updates.status = 'running';
        updates.suspensionReason = '';
        updates.suspendedAt = '';
        updates.cancelledAt = '';
        updates.cancellationReason = '';
      }
      if (rawUpdates.monthlyCost !== undefined) {
        const costNum = Number(rawUpdates.monthlyCost);
        if (!isNaN(costNum) && costNum >= 0) {
          updates.monthlyCost = costNum;
        }
      }
      auditAction = 'Service Renewed by Admin';
      auditDetail = `Service ${service.domain} renewed until ${nextRenewalDate} by Admin (Status: ${updates.status || service.status}).`;
    } else if (updates.status === 'suspended' && !updates.suspendedAt) {
      updates.suspendedAt = new Date().toISOString();
      updates.suspensionReason =
        typeof updates.suspensionReason === 'string' && updates.suspensionReason.trim()
          ? updates.suspensionReason.trim().slice(0, 200)
          : 'Suspended by Administrator';
    } else if (updates.status === 'cancelled' && !updates.cancelledAt) {
      updates.cancelledAt = new Date().toISOString();
      updates.cancellationReason =
        typeof updates.cancellationReason === 'string' && updates.cancellationReason.trim()
          ? updates.cancellationReason.trim().slice(0, 200)
          : 'Cancelled by Administrator';
    } else if (updates.status === 'running') {
      updates.suspensionReason = '';
      updates.suspendedAt = '';
      updates.cancelledAt = '';
      updates.cancellationReason = '';
    }

    const updated = await db.updateService(params.id, updates);
    if (!updated) {
      return NextResponse.json({ error: 'Service not found' }, { status: 404 });
    }

    // Sync lifecycle state back to linked Vendor Reseller Asset if present
    if (updated.vendorAssetId) {
      const vendorUpdates: Record<string, any> = {};
      if (updated.status === 'suspended') vendorUpdates.status = 'suspended';
      else if (updated.status === 'cancelled') vendorUpdates.status = 'cancelled';
      else if (updated.status === 'running') vendorUpdates.status = 'active';
      if (updates.renewalDate) vendorUpdates.serviceExpiryDate = updates.renewalDate;
      if (updates.monthlyCost !== undefined) vendorUpdates.clientSellingPriceINR = updates.monthlyCost;
      if (Object.keys(vendorUpdates).length > 0) {
        await db.updateResellerAsset(updated.vendorAssetId, vendorUpdates);
      }
    }

    if (auditAction) {
      await db.addLog({
        type: 'server',
        action: auditAction,
        detail: auditDetail,
        actor: session.name,
      });
    } else if (body.renewalDate || body.status) {
      await db.addLog({
        type: 'server',
        action: 'Server Status/Renewal Updated',
        detail: `Service ${updated.domain} updated: Renewal Date -> ${updated.renewalDate}, Status -> ${updated.status}.`,
        actor: session.name,
      });
    }

    if (
      body.rootUser !== undefined ||
      body.rootPassword !== undefined ||
      body.hasBackupAddon !== undefined ||
      body.loginInstructions !== undefined
    ) {
      await db.addLog({
        type: 'server',
        action: 'Server Credentials / Configuration Updated',
        detail: `Server credentials/configuration updated for ${updated.domain} (${updated.ip}) by Admin.`,
        actor: session.name,
      });
    }

    const { rootPassword: _rp, controlPanelPassword: _cpp, ...safeUpdated } = updated;
    return NextResponse.json({
      success: true,
      message: 'Service updated successfully',
      service: safeUpdated,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to update service' }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { id: string } }
) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const success = await db.deleteService(params.id);
    if (!success) {
      return NextResponse.json({ error: 'Service not found' }, { status: 404 });
    }

    await db.addLog({
      type: 'server',
      action: 'Server Terminated',
      detail: `Service node ${params.id} was terminated by Administrator.`,
      actor: session.name,
    });

    return NextResponse.json({ success: true, message: 'Server node deleted' });
  } catch {
    return NextResponse.json({ error: 'Failed to delete service' }, { status: 500 });
  }
}
