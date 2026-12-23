import crypto from 'crypto';
import { db, Order, OrderItem, ServiceNode } from './db';
import { repos, DEFAULT_ORG_ID, genId } from './mongo/repositories';
import { sendOrderReceipt } from './email';
import { customerPlanName } from './service-view';
import type { NxPaymentIntent } from './nexdeploy/types';

/**
 * Every rupee that moves goes through a payment intent:
 *   1. startPayment() records what is being bought and the server-computed amount.
 *   2. The customer pays (Razorpay), or the wallet is debited.
 *   3. settle() delivers the purchase exactly once, whichever of the browser callback and
 *      the Razorpay webhook arrives first.
 */

export type GatewayMethod = 'upi' | 'card' | 'netbanking';
export type PaymentMethod = GatewayMethod | 'wallet';
export const PAYMENT_METHODS: PaymentMethod[] = ['upi', 'card', 'netbanking', 'wallet'];

export interface OrderPayload {
  items: OrderItem[];
  userName: string;
  userEmail: string;
  company?: string;
  gstin?: string;
  billingAddress?: string;
  billingState?: string;
  couponCode?: string;
  discountAmount?: number;
  node?: ServiceNode['node'];
}

export interface RenewalPayload {
  serviceId: string;
  months: number;
  subtotal: number;
}

export class PaymentError extends Error {
  constructor(message: string, public status = 400) {
    super(message);
    this.name = 'PaymentError';
  }
}

const RAZORPAY_API = process.env.RAZORPAY_API_BASE || 'https://api.razorpay.com/v1';
const STALE_FULFILMENT_MS = 2 * 60 * 1000;

function razorpayKeys() {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  return keyId && keySecret ? { keyId, keySecret } : null;
}

export function gatewayMode(): 'razorpay' | 'simulated' | 'unavailable' {
  if (razorpayKeys()) return 'razorpay';
  // The simulator hands out goods without money, so production must opt in explicitly.
  if (process.env.NODE_ENV !== 'production' || process.env.PAYMENTS_ALLOW_SIMULATED === 'true') return 'simulated';
  return 'unavailable';
}

async function razorpay<T>(path: string, body?: Record<string, any>): Promise<T> {
  const keys = razorpayKeys();
  if (!keys) throw new PaymentError('Online payment is not configured', 503);
  let res: Response;
  try {
    res = await fetch(`${RAZORPAY_API}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        Authorization: `Basic ${Buffer.from(`${keys.keyId}:${keys.keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: 'no-store',
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new PaymentError('The payment gateway could not be reached. You have not been charged.', 502);
  }
  const data: any = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error(`[payments] Razorpay ${path} returned ${res.status}: ${data?.error?.description || 'no detail'}`);
    throw new PaymentError('The payment gateway rejected the request. Please try again.', 502);
  }
  return data as T;
}

export interface CheckoutDetails {
  intentId: string;
  provider: 'razorpay' | 'simulated';
  method: GatewayMethod;
  amountINR: number;
  keyId?: string;
  providerOrderId?: string;
}

export interface SettledPayment {
  intentId: string;
  duplicate: boolean;
  order?: Order;
  walletBalance?: number;
  renewalDate?: string;
}

export type StartResult = { settled: SettledPayment } | { checkout: CheckoutDetails };

function checkoutDetails(intent: NxPaymentIntent): CheckoutDetails {
  return {
    intentId: intent.id,
    provider: intent.provider as 'razorpay' | 'simulated',
    method: intent.method as GatewayMethod,
    amountINR: intent.amountINR,
    keyId: intent.provider === 'razorpay' ? razorpayKeys()?.keyId : undefined,
    providerOrderId: intent.providerOrderId,
  };
}

export async function startPayment(params: {
  userId: string;
  purpose: NxPaymentIntent['purpose'];
  method: PaymentMethod;
  amountINR: number;
  payload: Record<string, any>;
  idempotencyKey?: string;
}): Promise<StartResult> {
  const { userId, purpose, method, amountINR, payload } = params;
  if (!Number.isInteger(amountINR) || amountINR < 0) throw new PaymentError('Invalid payment amount');

  const mode = method === 'wallet' ? 'wallet' : gatewayMode();
  // A coupon can bring the total to zero; there is nothing to charge then.
  const provider = amountINR === 0 ? 'wallet' : mode;
  if (provider === 'unavailable') {
    throw new PaymentError(
      'Online payment is not configured on this site yet. Please pay from your wallet or contact support.',
      503
    );
  }

  // The same key always maps to the same intent, so a double click cannot pay twice.
  const id = params.idempotencyKey
    ? `pi_${crypto.createHash('sha256').update(`${userId}:${purpose}:${params.idempotencyKey}`).digest('hex').slice(0, 32)}`
    : genId('pi');
  const now = new Date().toISOString();
  let intent: NxPaymentIntent;
  try {
    intent = await repos.paymentIntents.insert({
      id,
      orgId: DEFAULT_ORG_ID,
      userId,
      purpose,
      provider,
      method,
      amountINR,
      payload,
      status: 'created',
      createdAt: now,
      updatedAt: now,
    });
  } catch (err: any) {
    if (err?.code !== 11000) throw err;
    const existing = await repos.paymentIntents.getById(id);
    if (!existing) throw err;
    if (existing.status === 'paid') return { settled: await describeSettled(existing, true) };
    if (existing.amountINR !== amountINR || existing.method !== method) {
      throw new PaymentError('The order changed after payment started. Please refresh and try again.', 409);
    }
    intent = existing;
  }

  if (intent.provider === 'wallet') return { settled: await payFromWallet(intent) };

  if (intent.provider === 'razorpay' && !intent.providerOrderId) {
    const rzp = await razorpay<{ id: string }>('/orders', {
      amount: amountINR * 100,
      currency: 'INR',
      receipt: intent.id.slice(0, 40),
      notes: { intentId: intent.id, purpose },
    });
    intent = (await repos.paymentIntents.updateById(intent.id, { providerOrderId: rzp.id })) || intent;
  }
  return { checkout: checkoutDetails(intent) };
}

/** Only one caller can hold an intent in `fulfilling`; an interrupted one can be resumed later. */
async function claim(intent: NxPaymentIntent, updates: Partial<NxPaymentIntent> = {}): Promise<NxPaymentIntent | null> {
  const now = new Date();
  return repos.paymentIntents.updateOneWhere(
    {
      id: intent.id,
      $or: [
        { status: { $in: ['created', 'failed'] } },
        { status: 'fulfilling', updatedAt: { $lt: new Date(now.getTime() - STALE_FULFILMENT_MS).toISOString() } },
      ],
    } as any,
    { ...updates, status: 'fulfilling', updatedAt: now.toISOString(), failureReason: undefined }
  );
}

async function payFromWallet(intent: NxPaymentIntent): Promise<SettledPayment> {
  const claimed = await claim(intent);
  if (!claimed) return waitForSettlement(intent.id);

  // An interrupted earlier attempt may already have taken the money.
  const debitKey = `debit:${claimed.id}`;
  const alreadyDebited = await db.getWalletTransactionByKey(claimed.userId, debitKey);
  if (!alreadyDebited && claimed.amountINR > 0) {
    const debited = await db.debitWallet(claimed.userId, claimed.amountINR);
    if (!debited) {
      await fail(claimed.id, 'Insufficient wallet balance');
      const user = await db.getUserById(claimed.userId);
      throw new PaymentError(
        `Insufficient wallet balance (₹${(user?.walletBalance ?? 0).toLocaleString('en-IN')}). Total due with GST is ₹${claimed.amountINR.toLocaleString('en-IN')}.`
      );
    }
    await db.addWalletTransaction({
      userId: claimed.userId,
      type: 'debit',
      amountINR: claimed.amountINR,
      description: describePurpose(claimed),
      paymentMethod: 'wallet',
      status: 'completed',
      referenceId: claimed.id,
      idempotencyKey: debitKey,
    });
  }
  return settle(claimed);
}

async function fail(intentId: string, reason: string): Promise<void> {
  await repos.paymentIntents.updateById(intentId, {
    status: 'failed',
    failureReason: reason,
    updatedAt: new Date().toISOString(),
  });
}

function describePurpose(intent: NxPaymentIntent): string {
  if (intent.purpose === 'order') {
    return `Order: ${(intent.payload as OrderPayload).items.map((i) => i.planName).join(', ')}`;
  }
  if (intent.purpose === 'renewal') return `Service renewal (${(intent.payload as RenewalPayload).months} month)`;
  return `Wallet top-up via ${intent.method.toUpperCase()}`;
}

/** Delivers a paid purchase. Each step is idempotent on the intent id, so a retry is safe. */
async function settle(intent: NxPaymentIntent): Promise<SettledPayment> {
  let resultId = intent.id;

  if (intent.purpose === 'order') {
    const p = intent.payload as OrderPayload;
    const order = await db.createOrder({
      ...p,
      userId: intent.userId,
      paymentMethod: intent.method,
      paymentStatus: 'paid',
      idempotencyKey: intent.id,
      transactionRef: intent.providerPaymentId || intent.id,
    });
    if (p.couponCode) await db.incrementCouponUsage(p.couponCode);
    resultId = order.id;
  } else if (intent.purpose === 'renewal') {
    const p = intent.payload as RenewalPayload;
    const [service, owner] = await Promise.all([db.getServiceById(p.serviceId), db.getUserById(intent.userId)]);
    if (!service || !owner) throw new PaymentError('The service for this renewal no longer exists', 409);
    const renewed = await db.applyRenewal(service.id, p.months, intent.id);
    if (!renewed) throw new PaymentError('The service changed while it was being renewed. Please retry.', 409);
    if (renewed.vendorAssetId) {
      await db.updateResellerAsset(renewed.vendorAssetId, { serviceExpiryDate: renewed.renewalDate, status: 'active' });
    }
    const order = await db.createOrder({
      userId: owner.id,
      userName: owner.name,
      userEmail: owner.email,
      company: owner.company,
      gstin: owner.gstin,
      billingAddress: [owner.address, owner.city, owner.state, owner.pinCode].filter(Boolean).join(', ') || undefined,
      billingState: owner.state,
      items: [
        {
          id: `item_${intent.id}`,
          planId: `renew-${p.months}m`,
          planName: `${customerPlanName(service)} (${p.months} Month Renewal)`,
          billingCycle: 'monthly',
          unitPrice: p.subtotal,
          domain: service.domain,
        },
      ],
      paymentMethod: intent.method,
      paymentStatus: 'paid',
      idempotencyKey: intent.id,
      transactionRef: intent.providerPaymentId || intent.id,
      renewalServiceId: service.id,
      durationMonths: p.months,
      skipProvision: true,
    });
    resultId = order.id;
  } else {
    const creditKey = `credit:${intent.id}`;
    if (!(await db.getWalletTransactionByKey(intent.userId, creditKey))) {
      if (!(await db.creditWallet(intent.userId, intent.amountINR))) {
        throw new PaymentError('The account for this top-up no longer exists', 409);
      }
      const txn = await db.addWalletTransaction({
        userId: intent.userId,
        type: 'credit',
        amountINR: intent.amountINR,
        description: describePurpose(intent),
        paymentMethod: intent.method,
        status: 'completed',
        referenceId: intent.providerPaymentId || intent.id,
        idempotencyKey: creditKey,
      });
      resultId = txn.id;
    }
  }

  const paid = await repos.paymentIntents.updateById(intent.id, {
    status: 'paid',
    resultId,
    updatedAt: new Date().toISOString(),
  });
  const result = await describeSettled(paid || { ...intent, resultId }, false);
  if (result.order) void sendOrderReceipt(result.order);
  return result;
}

async function describeSettled(intent: NxPaymentIntent, duplicate: boolean): Promise<SettledPayment> {
  const user = await db.getUserById(intent.userId);
  const order = intent.purpose !== 'wallet_topup' && intent.resultId ? await db.getOrderById(intent.resultId) : undefined;
  const service =
    intent.purpose === 'renewal' ? await db.getServiceById((intent.payload as RenewalPayload).serviceId) : undefined;
  return {
    intentId: intent.id,
    duplicate,
    order,
    walletBalance: user?.walletBalance ?? 0,
    renewalDate: service?.renewalDate,
  };
}

/** Another request (usually the webhook) is delivering this purchase: wait briefly for it. */
async function waitForSettlement(intentId: string): Promise<SettledPayment> {
  for (let i = 0; i < 20; i++) {
    const intent = await repos.paymentIntents.getById(intentId);
    if (intent?.status === 'paid') return describeSettled(intent, true);
    if (intent?.status === 'failed') break;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new PaymentError('This payment is still being processed. Check your orders in a minute.', 409);
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Browser callback after checkout. Trusts nothing except Razorpay's signature. */
export async function confirmPayment(
  userId: string,
  input: { intentId?: unknown; razorpayPaymentId?: unknown; razorpaySignature?: unknown; simulate?: unknown }
): Promise<SettledPayment> {
  const intent = typeof input.intentId === 'string' ? await repos.paymentIntents.getById(input.intentId) : null;
  if (!intent || intent.userId !== userId) throw new PaymentError('Payment not found', 404);
  if (intent.status === 'paid') return describeSettled(intent, true);

  if (intent.provider === 'simulated') {
    if (gatewayMode() !== 'simulated') throw new PaymentError('Simulated payments are disabled', 403);
    if (input.simulate !== 'success') {
      await fail(intent.id, 'Simulated failure');
      throw new PaymentError('Payment failed or was cancelled. Nothing was charged.', 402);
    }
    const claimed = await claim(intent, { providerPaymentId: `sim_${intent.id.slice(-12)}` });
    return claimed ? settle(claimed) : waitForSettlement(intent.id);
  }

  if (intent.provider !== 'razorpay') throw new PaymentError('This payment does not need confirmation');
  const { razorpayPaymentId: paymentId, razorpaySignature: signature } = input;
  const keys = razorpayKeys();
  if (!keys) throw new PaymentError('Online payment is not configured', 503);
  if (typeof paymentId !== 'string' || typeof signature !== 'string' || !intent.providerOrderId) {
    throw new PaymentError('Incomplete payment confirmation');
  }
  const expected = crypto
    .createHmac('sha256', keys.keySecret)
    .update(`${intent.providerOrderId}|${paymentId}`)
    .digest('hex');
  if (!safeEqual(expected, signature)) throw new PaymentError('Payment signature is invalid', 400);

  const claimed = await claim(intent, { providerPaymentId: paymentId });
  return claimed ? settle(claimed) : waitForSettlement(intent.id);
}

/**
 * Razorpay webhook: covers customers who pay and then close the tab.
 * Returns false when the signature is wrong. Throws when delivery failed, so Razorpay retries.
 */
export async function handleRazorpayWebhook(rawBody: string, signature: string | null): Promise<boolean> {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !signature) return false;
  if (!safeEqual(crypto.createHmac('sha256', secret).update(rawBody).digest('hex'), signature)) return false;

  const event = JSON.parse(rawBody);
  if (event.event !== 'payment.captured' && event.event !== 'order.paid') return true;
  const payment = event.payload?.payment?.entity;
  if (!payment?.order_id) return true;
  const intent = await repos.paymentIntents.findOne({ providerOrderId: String(payment.order_id) });
  if (!intent || intent.status === 'paid') return true;
  if (Number(payment.amount) !== intent.amountINR * 100 || payment.currency !== 'INR') {
    console.error(`[payments] amount mismatch for ${intent.id}: received ${payment.amount} ${payment.currency}`);
    return true;
  }
  const claimed = await claim(intent, { providerPaymentId: String(payment.id) });
  if (claimed) await settle(claimed);
  // Another request holds it. Ask Razorpay to deliver again in case that request does not finish.
  else if ((await repos.paymentIntents.getById(intent.id))?.status !== 'paid') throw new Error('Payment is being processed');
  return true;
}
