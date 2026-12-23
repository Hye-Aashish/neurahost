'use client';

import { useCallback, useEffect, useState } from 'react';
import { cycleMonths } from './billing-cycle';
import { useAppStore } from './store';

/**
 * Cart totals with the coupon re-checked by the server whenever the cart changes. These are for
 * display; the order API computes the amount that is actually charged.
 */
export function useCartTotals() {
  const cartItems = useAppStore((s) => s.cartItems);
  const couponCode = useAppStore((s) => s.couponCode);
  const setCouponCode = useAppStore((s) => s.setCouponCode);
  const [discount, setDiscount] = useState(0);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);

  const subtotal = cartItems.reduce((sum, i) => sum + i.unitPrice * cycleMonths(i.billingCycle), 0);

  useEffect(() => {
    if (!couponCode || subtotal === 0) {
      setDiscount(0);
      return;
    }
    let current = true;
    setCouponLoading(true);
    fetch('/api/coupons/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: couponCode, subtotal }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (!current) return;
        if (data.valid) {
          setDiscount(Number(data.discountAmount) || 0);
          setCouponError(null);
        } else {
          setDiscount(0);
          setCouponCode('');
          setCouponError(data.error || 'Invalid or expired promo code.');
        }
      })
      .catch(() => {
        if (!current) return;
        setDiscount(0);
        setCouponCode('');
        setCouponError('The promo code could not be checked. Please try again.');
      })
      .finally(() => {
        if (current) setCouponLoading(false);
      });
    return () => {
      current = false;
    };
  }, [couponCode, subtotal, setCouponCode]);

  const applyCoupon = useCallback(
    (code: string) => {
      setCouponError(null);
      setCouponCode(code.trim().toUpperCase());
    },
    [setCouponCode]
  );
  const removeCoupon = useCallback(() => {
    setCouponError(null);
    setCouponCode('');
  }, [setCouponCode]);

  const taxable = Math.max(0, subtotal - discount);
  const gst18 = Math.round(taxable * 0.18);
  return {
    cartItems,
    subtotal,
    discount,
    gst18,
    grandTotal: taxable + gst18,
    couponCode: discount > 0 ? couponCode : '',
    couponError,
    couponLoading,
    applyCoupon,
    removeCoupon,
  };
}
