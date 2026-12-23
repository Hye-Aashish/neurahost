import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireSession, isPlainString } from '@/lib/auth';
import { PaymentError, startPayment } from '@/lib/payments';

export async function GET(request: Request) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const user = await db.getUserById(session.id);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    const transactions = await db.getWalletTransactions(session.id);
    return NextResponse.json({
      success: true,
      walletBalance: user.walletBalance ?? 0,
      transactions,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch wallet data' }, { status: 500 });
  }
}

/** Starts a top-up. The balance changes only after the payment is confirmed. */
export async function POST(request: Request) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const body = await request.json();
    const amountINR = Math.round(Number(body.amountINR));
    const method = body.paymentMethod || 'upi';

    if (!Number.isFinite(amountINR) || amountINR < 100 || amountINR > 500000) {
      return NextResponse.json({ error: 'Top-up amount must be between ₹100 and ₹5,00,000' }, { status: 400 });
    }
    if (!['upi', 'card', 'netbanking'].includes(method)) {
      return NextResponse.json({ error: 'Invalid payment method' }, { status: 400 });
    }

    const result = await startPayment({
      userId: session.id,
      purpose: 'wallet_topup',
      method,
      amountINR,
      payload: {},
      idempotencyKey: isPlainString(body.idempotencyKey, 120) ? body.idempotencyKey.trim() : undefined,
    });
    if ('checkout' in result) {
      return NextResponse.json({ success: true, requiresPayment: true, checkout: result.checkout });
    }
    return NextResponse.json({ success: true, ...result.settled });
  } catch (err) {
    if (err instanceof PaymentError) return NextResponse.json({ error: err.message }, { status: err.status });
    console.error('Wallet top-up error:', err);
    return NextResponse.json({ error: 'Failed to start wallet top-up' }, { status: 500 });
  }
}