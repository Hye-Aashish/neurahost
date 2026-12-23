import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { requireAdmin, isPlainString } from '@/lib/auth';
import { optionalDate } from '@/lib/api-schemas';
import { errorResponse, parse } from '@/lib/nexdeploy/admin-route';

/** Empty or zero means that the coupon has no usage limit. */
const usageLimit = (v: unknown) => (Number(v) >= 1 ? Math.floor(Number(v)) : undefined);

export async function GET(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const coupons = await db.getCoupons();
    return NextResponse.json({ success: true, count: coupons.length, coupons });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch coupons' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const {
      code,
      discountType = 'percentage',
      discountValue,
      minOrderValueINR = 0,
      maxUsageLimit,
      expiryDate,
      isActive = true,
    } = body;

    if (!isPlainString(code, 40) || !code.trim() || discountValue === undefined) {
      return NextResponse.json(
        { error: 'Valid coupon code and discount value are required' },
        { status: 400 }
      );
    }

    const cleanType = discountType === 'fixed_inr' ? 'fixed_inr' : 'percentage';
    const numericVal = Number(discountValue);
    if (!Number.isFinite(numericVal) || numericVal <= 0 || (cleanType === 'percentage' && numericVal > 100)) {
      return NextResponse.json(
        { error: 'Discount value must be > 0 (and <= 100 for percentage discounts)' },
        { status: 400 }
      );
    }

    const expiry = parse(optionalDate, expiryDate);
    const existing = await db.getCouponByCode(code.trim());
    if (existing) {
      return NextResponse.json(
        { error: `Coupon code "${code.trim().toUpperCase()}" already exists` },
        { status: 409 }
      );
    }

    const newCoupon = await db.createCoupon({
      code: code.trim().toUpperCase(),
      discountType: cleanType,
      discountValue: numericVal,
      minOrderValueINR: Math.max(0, Number(minOrderValueINR) || 0),
      maxUsageLimit: usageLimit(maxUsageLimit),
      expiryDate: expiry,
      isActive: Boolean(isActive),
    });

    return NextResponse.json({
      success: true,
      message: `Coupon ${newCoupon.code} created successfully`,
      coupon: newCoupon,
    });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const body = await request.json();
    const { id, ...updates } = body;

    if (!isPlainString(id, 80) || !id.trim()) {
      return NextResponse.json({ error: 'Coupon ID is required' }, { status: 400 });
    }

    const safeUpdates: Record<string, unknown> = {};
    if (typeof updates.isActive === 'boolean') safeUpdates.isActive = updates.isActive;
    if (updates.discountType === 'percentage' || updates.discountType === 'fixed_inr') {
      safeUpdates.discountType = updates.discountType;
    }
    if (updates.discountValue !== undefined) {
      const val = Number(updates.discountValue);
      if (!Number.isFinite(val) || val <= 0) {
        return NextResponse.json({ error: 'Discount value must be greater than 0' }, { status: 400 });
      }
      safeUpdates.discountValue = val;
    }
    if (updates.minOrderValueINR !== undefined) {
      safeUpdates.minOrderValueINR = Math.max(0, Number(updates.minOrderValueINR) || 0);
    }
    if (updates.maxUsageLimit !== undefined) {
      safeUpdates.maxUsageLimit = usageLimit(updates.maxUsageLimit);
    }
    if (updates.expiryDate !== undefined) safeUpdates.expiryDate = parse(optionalDate, updates.expiryDate);
    const current = (await db.getCoupons()).find((c) => c.id === id.trim());
    const next = { ...current, ...safeUpdates };
    if (next.discountType === 'percentage' && Number(next.discountValue) > 100) {
      return NextResponse.json({ error: 'A percentage discount cannot be more than 100' }, { status: 400 });
    }

    const updated = await db.updateCoupon(id.trim(), safeUpdates);
    if (!updated) {
      return NextResponse.json({ error: 'Coupon not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, coupon: updated });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await requireAdmin(request);
    if (auth.errorResponse) return auth.errorResponse;

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'Coupon ID is required' }, { status: 400 });
    }

    const success = await db.deleteCoupon(id);
    if (!success) {
      return NextResponse.json({ error: 'Coupon not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Coupon deleted successfully' });
  } catch {
    return NextResponse.json({ error: 'Failed to delete coupon' }, { status: 500 });
  }
}
