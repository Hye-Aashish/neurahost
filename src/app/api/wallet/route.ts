import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireSession, isPlainString } from '@/lib/auth';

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

export async function POST(request: Request) {
  try {
    const auth = await requireSession(request);
    if (auth.errorResponse) return auth.errorResponse;
    const { session } = auth;

    const body = await request.json();
    const amountINR = Number(body.amountINR);
    const paymentMethod = body.paymentMethod || 'upi';
    const paymentStatus = body.paymentStatus === 'failed' ? 'failed' : 'completed';
    const idempotencyKey = isPlainString(body.idempotencyKey, 120)
      ? body.idempotencyKey.trim()
      : undefined;

    if (!Number.isFinite(amountINR) || amountINR < 100 || amountINR > 500000) {
      return NextResponse.json(
        { error: 'Top-up amount must be between ₹100 and ₹5,00,000' },
        { status: 400 }
      );
    }

    if (!['upi', 'card', 'netbanking'].includes(paymentMethod)) {
      return NextResponse.json({ error: 'Invalid payment method' }, { status: 400 });
    }

    const result = await db.topUpWallet({
      userId: session.id,
      amountINR: Math.round(amountINR),
      paymentMethod,
      paymentStatus,
      idempotencyKey,
    });

    if (paymentStatus === 'failed') {
      return NextResponse.json(
        {
          success: false,
          error: 'Wallet top-up payment failed. Balance was not credited.',
          transaction: result.transaction,
          walletBalance: result.user.walletBalance ?? 0,
        },
        { status: 402 }
      );
    }

    return NextResponse.json({
      success: true,
      duplicate: Boolean(result.duplicate),
      message: result.duplicate
        ? 'Duplicate top-up request ignored'
        : `₹${Math.round(amountINR).toLocaleString('en-IN')} credited to wallet`,
      walletBalance: result.user.walletBalance ?? 0,
      transaction: result.transaction,
    });
  } catch {
    return NextResponse.json({ error: 'Failed to process wallet top-up' }, { status: 500 });
  }
}

