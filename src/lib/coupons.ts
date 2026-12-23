import type { Coupon } from './db';

export type CouponResult = { discount: number; error?: undefined } | { discount?: undefined; error: string };

/** The one place that decides whether a coupon applies and what it is worth. */
export function evaluateCoupon(coupon: Coupon | undefined, subtotal: number): CouponResult {
  if (!coupon) return { error: 'Invalid coupon code. Please check the spelling.' };
  if (!coupon.isActive) return { error: 'This coupon code is currently disabled.' };
  // The expiry date is the last day on which the coupon works, in Indian time.
  if (coupon.expiryDate && Date.parse(`${coupon.expiryDate.slice(0, 10)}T23:59:59+05:30`) < Date.now()) {
    return { error: 'This coupon code has expired.' };
  }
  if (coupon.maxUsageLimit && coupon.timesUsed >= coupon.maxUsageLimit) {
    return { error: 'This coupon has reached its maximum usage limit.' };
  }
  if (coupon.minOrderValueINR && subtotal < coupon.minOrderValueINR) {
    return { error: `This coupon needs a minimum order value of ₹${coupon.minOrderValueINR.toLocaleString('en-IN')}.` };
  }
  const value =
    coupon.discountType === 'percentage' ? Math.round(subtotal * (coupon.discountValue / 100)) : Math.round(coupon.discountValue);
  return { discount: Math.min(subtotal, value) };
}
