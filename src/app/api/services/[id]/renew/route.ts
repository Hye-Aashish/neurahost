import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireSession, isPlainString } from '@/lib/auth';
import { PAYMENT_METHODS, PaymentError, startPayment } from '@/lib/payments';

const DISCOUNT_BY_MONTHS: Record<number, number> = { 1: 1, 3: 0.95, 6: 0.9, 12: 0.85 };

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const service = await db.getServiceById(params.id);
    if (!service) {
      return NextResponse.json({ error: 'Service not found' }, { status: 404 });
    }
    // Staff extend services through PATCH /api/services/[id]; this route always charges the owner.
    if (service.userId !== session.id) {
      return NextResponse.json({ error: 'Forbidden: You can only renew your own purchased services' }, { status: 403 });
    }
    if (service.status === 'cancelled') {
      return NextResponse.json(
        { error: 'This service has been cancelled and cannot be renewed. Please contact support or place a new order.' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const months = Number(body.months);
    const method = body.paymentMethod || 'wallet';
    const discount = DISCOUNT_BY_MONTHS[months];
    if (!discount) {
      return NextResponse.json(
        { error: 'Invalid renewal period. Allowed durations are 1, 3, 6, or 12 months.' },
        { status: 400 }
      );
    }
    if (!PAYMENT_METHODS.includes(method)) {
      return NextResponse.json({ error: 'Invalid payment method' }, { status: 400 });
    }
    const monthlyRate = Number(service.monthlyCost);
    if (!Number.isFinite(monthlyRate) || monthlyRate <= 0) {
      return NextResponse.json(
        { error: 'This service has no renewal price set. Please contact support.' },
        { status: 400 }
      );
    }

    // Prices come from the stored service, never from the client.
    const subtotal = Math.round(monthlyRate * months * discount);
    const gst18 = Math.round(subtotal * 0.18);
    const grandTotal = subtotal + gst18;

    const result = await startPayment({
      userId: session.id,
      purpose: 'renewal',
      method,
      amountINR: grandTotal,
      payload: { serviceId: service.id, months, subtotal },
      idempotencyKey: isPlainString(body.idempotencyKey, 120) ? body.idempotencyKey.trim() : undefined,
    });
    if ('checkout' in result) {
      return NextResponse.json({ success: true, requiresPayment: true, checkout: result.checkout });
    }
    return NextResponse.json({
      success: true,
      message: `Service renewed until ${result.settled.renewalDate}`,
      ...result.settled,
      newWalletBalance: result.settled.walletBalance,
      subtotal,
      gst18,
      grandTotal,
    });
  } catch (err) {
    if (err instanceof PaymentError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('Renewal error:', err);
    return NextResponse.json({ error: 'Failed to process service renewal' }, { status: 500 });
  }
}

/** Lets the owner turn monthly renewal from the wallet on or off. */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const auth = await requireSession(request);
  if (auth.errorResponse) return auth.errorResponse;
  const service = await db.getServiceById(params.id);
  if (!service || service.userId !== auth.session.id) {
    return NextResponse.json({ error: 'Service not found' }, { status: 404 });
  }
  const { autoRenew } = await request.json().catch(() => ({}));
  if (typeof autoRenew !== 'boolean') return NextResponse.json({ error: 'autoRenew must be true or false' }, { status: 400 });
  await db.updateService(service.id, { autoRenew, autoRenewNotice: undefined });
  return NextResponse.json({ success: true, autoRenew });
}
