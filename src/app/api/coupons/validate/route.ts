import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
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

    if (!coupon) {
      return NextResponse.json(
        { valid: false, error: 'Invalid coupon code. Please check spelling.' },
        { status: 404 }
      );
    }

    if (!coupon.isActive) {
      return NextResponse.json(
        { valid: false, error: 'This coupon code is currently disabled.' },
        { status: 400 }
      );
    }

    if (coupon.expiryDate && new Date(coupon.expiryDate).getTime() < Date.now()) {
      return NextResponse.json(
        { valid: false, error: 'This coupon code has expired.' },
        { status: 400 }
      );
    }

    if (coupon.maxUsageLimit && coupon.timesUsed >= coupon.maxUsageLimit) {
      return NextResponse.json(
        { valid: false, error: 'This coupon has reached its maximum usage limit.' },
        { status: 400 }
      );
    }

    if (coupon.minOrderValueINR && subtotal < coupon.minOrderValueINR) {
      return NextResponse.json(
        {
          valid: false,
          error: `Minimum order value of ₹${coupon.minOrderValueINR.toLocaleString('en-IN')} required for this coupon.`,
        },
        { status: 400 }
      );
    }

    let discountAmount = 0;
    if (coupon.discountType === 'percentage') {
      discountAmount = Math.round(subtotal * (coupon.discountValue / 100));
    } else {
      discountAmount = Math.min(subtotal, coupon.discountValue);
    }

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
