import { db, ResellerAsset, ServiceNode, toDateOnly, User } from './db';
import { sendEmail, sendServiceReady } from './email';
import { PaymentError, startPayment } from './payments';
import { customerPlanName } from './service-view';

/** The fields that belong to a status, so that a stale reason never outlives a suspension. */
export function statusFields(status: ServiceNode['status'], reason?: string): Partial<ServiceNode> {
  const at = new Date().toISOString();
  return {
    status,
    suspensionReason: status === 'suspended' ? reason || 'Suspended by Administrator' : '',
    suspendedAt: status === 'suspended' ? at : '',
    cancellationReason: status === 'cancelled' ? reason || 'Cancelled by Administrator' : '',
    cancelledAt: status === 'cancelled' ? at : '',
  };
}

/** Everything that has to follow a change made to a service. */
export async function afterServiceChange(before: ServiceNode, after: ServiceNode): Promise<void> {
  if (after.vendorAssetId) {
    const status = ({ suspended: 'suspended', cancelled: 'cancelled', running: 'active' } as const)[after.status as 'running'];
    await db.updateResellerAsset(after.vendorAssetId, {
      ...(status ? { status } : {}),
      serviceExpiryDate: after.renewalDate,
      clientSellingPriceINR: after.monthlyCost,
    });
  }
  if (before.status !== 'provisioning' || after.status === 'provisioning') return;
  await db.completeOrderIfProvisioned(after.orderId);
  if (after.status === 'running') {
    const owner = await db.getUserById(after.userId);
    if (owner) void sendServiceReady(owner, { planName: customerPlanName(after), domain: after.domain });
  }
}

export interface NewServiceInput {
  user: User;
  planName: string;
  domain: string;
  ip?: string;
  node: string;
  monthlyCost: number;
  renewalDate: string;
  asset?: ResellerAsset;
  rootUser?: string;
  rootPassword?: string;
  sshPort?: number;
  loginInstructions?: string;
  hasBackupAddon?: boolean;
  backupDetails?: string;
  controlPanelUrl?: string;
  controlPanelUser?: string;
  controlPanelPassword?: string;
  autoRenew?: boolean;
}

/** Adds a service by hand. Without an address it stays in setup until an administrator enters one. */
export function createManualService(input: NewServiceInput): Promise<ServiceNode> {
  const { user, asset, ip = '', rootUser = 'root', sshPort = 22, ...rest } = input;
  return db.createService({
    ...rest,
    userId: user.id,
    userName: user.name,
    ip,
    rootUser,
    sshPort,
    status: ip ? 'running' : 'provisioning',
    cpu: 0,
    ram: 0,
    storage: 0,
    bandwidthGB: 0,
    ...(asset ? { vendorAssetId: asset.id, vendorName: asset.vendorName, vendorCostINR: asset.vendorCostINR } : {}),
  });
}

/**
 * Renews services whose owner turned on auto-renew, from the wallet, one month at a time, starting
 * a day before they expire. The payment key contains the expiry date, so several workers or a
 * restart cannot charge the same month twice.
 */
export async function runAutoRenewals(): Promise<number> {
  const dueBy = toDateOnly(new Date(Date.now() + 86_400_000));
  const due = (await db.getServices()).filter(
    (s) => s.autoRenew && s.status === 'running' && s.monthlyCost > 0 && s.renewalDate && s.renewalDate <= dueBy
  );
  let renewed = 0;
  for (const s of due) {
    const owner = await db.getUserById(s.userId);
    if (!owner) continue;
    const subtotal = Math.round(s.monthlyCost);
    const total = subtotal + Math.round(subtotal * 0.18);
    if ((owner.walletBalance || 0) < total) {
      if (s.autoRenewNotice === s.renewalDate) continue;
      await db.updateService(s.id, { autoRenewNotice: s.renewalDate });
      await db.addLog({
        type: 'order',
        action: 'Auto-Renewal Skipped',
        detail: `${s.domain} expires on ${s.renewalDate}: the wallet of ${owner.name} does not cover ₹${total}.`,
        actor: 'System',
      });
      await sendEmail({
        to: owner.email,
        subject: `${s.domain} could not be renewed automatically`,
        text: `Hello ${owner.name},\n\nYour service ${s.domain} expires on ${s.renewalDate}. Renewing it for one month costs INR ${total} including GST, which is more than your wallet balance. Please add money to your wallet or renew it from the Renewals page.`,
      });
      continue;
    }
    try {
      await startPayment({
        userId: owner.id,
        purpose: 'renewal',
        method: 'wallet',
        amountINR: total,
        payload: { serviceId: s.id, months: 1, subtotal },
        idempotencyKey: `auto:${s.id}:${s.renewalDate}:${total}`,
      });
      renewed++;
    } catch (err) {
      // The next run tries again; a payment that is still settling is not an error.
      if (!(err instanceof PaymentError)) throw err;
      console.error(`[auto-renew] ${s.id}: ${err.message}`);
    }
  }
  return renewed;
}
