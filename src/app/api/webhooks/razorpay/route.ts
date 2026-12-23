import { NextResponse } from 'next/server';
import { handleRazorpayWebhook } from '@/lib/payments';

export async function POST(request: Request) {
  try {
    const accepted = await handleRazorpayWebhook(await request.text(), request.headers.get('x-razorpay-signature'));
    if (!accepted) return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
    return NextResponse.json({ success: true });
  } catch (err) {
    // A 5xx makes Razorpay deliver the event again.
    console.error('Razorpay webhook error:', err);
    return NextResponse.json({ error: 'Webhook processing failed' }, { status: 500 });
  }
}