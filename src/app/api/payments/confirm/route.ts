import { NextResponse } from 'next/server';
import { requireSession } from '@/lib/auth';
import { confirmPayment, PaymentError } from '@/lib/payments';

export async function POST(request: Request) {
  const auth = await requireSession(request);
  if (auth.errorResponse) return auth.errorResponse;
  try {
    const body = await request.json();
    const settled = await confirmPayment(auth.session.id, body);
    return NextResponse.json({ success: true, ...settled });
  } catch (err) {
    if (err instanceof PaymentError) {
      return NextResponse.json({ success: false, error: err.message }, { status: err.status });
    }
    console.error('Payment confirmation error:', err);
    return NextResponse.json(
      { success: false, error: 'We could not confirm the payment yet. If you were charged, it will appear in your orders shortly.' },
      { status: 500 }
    );
  }
}