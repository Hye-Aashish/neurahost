import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { evaluateCoupon } from '@/lib/coupons';
import { checkRateLimit, getClientIp, isPlainString } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`coupon_${ip}`, 25, 5 * 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { valid: false, error: 'Too many coupon validation requests. Please wait.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { code } = body;
    const subtotal = Math.max(0, Number(body.subtotal) || 0);

    if (!isPlainString(code, 40) || !code.trim()) {
      return NextResponse.json({ valid: false, error: 'Please enter a valid coupon code' }, { status: 400 });
    }

    const coupon = await db.getCouponByCode(code.trim());

    const result = evaluateCoupon(coupon, subtotal);
    if (!coupon || result.error !== undefined) {
      return NextResponse.json({ valid: false, error: result.error }, { status: coupon ? 400 : 404 });
    }
    const discountAmount = result.discount;
    const discountedSubtotal = Math.max(0, subtotal - discountAmount);

    return NextResponse.json({
      valid: true,
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discountAmount,
      discountedSubtotal,
      message: `Coupon ${coupon.code} applied: Save ₹${discountAmount.toLocaleString('en-IN')}!`,
    });
  } catch {
    return NextResponse.json({ valid: false, error: 'Failed to validate coupon' }, { status: 500 });
  }
}
