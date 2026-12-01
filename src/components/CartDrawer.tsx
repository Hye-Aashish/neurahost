'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { X, Trash2, ShieldCheck, ArrowRight, CheckCircle2, QrCode, CreditCard, TicketPercent } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export default function CartDrawer() {
  const router = useRouter();
  const isCartOpen = useAppStore((s) => s.isCartOpen);
  const closeCart = useAppStore((s) => s.closeCart);
  const cartItems = useAppStore((s) => s.cartItems);
  const removeFromCart = useAppStore((s) => s.removeFromCart);
  const clearCart = useAppStore((s) => s.clearCart);

  const [gstin, setGstin] = useState('');
  const [coupon, setCoupon] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponData, setCouponData] = useState<{ code: string; discountAmount: number } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkoutSuccess, setCheckoutSuccess] = useState(false);

  // Subtotal calculation
  const subtotal = cartItems.reduce((acc, item) => {
    const factor = item.billingCycle === 'annual' ? 12 : 1;
    return acc + item.unitPrice * factor;
  }, 0);

  const discount = couponData ? couponData.discountAmount : 0;
  const taxableAmount = Math.max(0, subtotal - discount);
  const gst18 = Math.round(taxableAmount * 0.18);
  const grandTotal = taxableAmount + gst18;

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coupon.trim()) return;

    setCouponError(null);
    try {
      const res = await fetch('/api/coupons/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: coupon.trim(), subtotal }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setCouponApplied(true);
        setCouponData({ code: data.code, discountAmount: data.discountAmount });
      } else {
        setCouponError(data.error || 'Invalid promo code');
      }
    } catch {
      setCouponError('Error validating coupon');
    }
  };

  const handleProceedToCheckout = () => {
    closeCart();
    router.push('/checkout');
  };

  const handleFinishOrder = () => {
    clearCart();
    setCheckoutSuccess(false);
    closeCart();
  };

  if (!isCartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden select-none">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-ink/40 backdrop-blur-xs transition-opacity"
        onClick={closeCart}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white border-l border-hairline shadow-2xl flex flex-col justify-between">
          {/* DRAWER HEADER */}
          <div className="p-6 border-b border-hairline flex items-center justify-between bg-white">
            <div className="flex items-center gap-3">
              <span className="font-display font-bold text-xl text-ink">
                Your Order
              </span>
              <span className="px-2 py-0.5 rounded-full bg-crimson-tint text-crimson font-mono text-xs font-semibold">
                {cartItems.length} {cartItems.length === 1 ? 'item' : 'items'}
              </span>
            </div>
            <button
              onClick={closeCart}
              className="p-1.5 rounded-md border border-hairline hover:bg-neutral-surface transition-colors text-ink-muted hover:text-ink"
              aria-label="Close cart drawer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* SUCCESS MODAL OVERLAY */}
          {checkoutSuccess ? (
            <div className="p-8 flex flex-col items-center justify-center text-center my-auto">
              <div className="w-16 h-16 rounded-full bg-success-bg flex items-center justify-center border border-success/30 mb-4">
                <CheckCircle2 className="w-10 h-10 text-success" />
              </div>
              <h3 className="font-display font-bold text-2xl text-ink mb-2">
                Order Confirmed
              </h3>
              <p className="font-body text-sm text-ink-muted mb-6 leading-relaxed">
                Order #NH-{Math.floor(100000 + Math.random() * 900000)} has been provisioned. Itemized Tax Invoice with 18% GST has been delivered to your email.
              </p>
              <div className="w-full p-4 rounded-lg bg-neutral-surface border border-hairline text-left font-mono text-xs space-y-2 mb-6">
                <div><span className="text-ink-muted">Assigned Node:</span> <strong>Mumbai BOM-1 (Tier-4)</strong></div>
                <div><span className="text-ink-muted">IP Address:</span> <strong>103.182.204.14</strong></div>
                <div><span className="text-ink-muted">Status:</span> <strong className="text-success">Active & Operational</strong></div>
              </div>
              <button
                onClick={handleFinishOrder}
                className="btn-primary w-full text-center"
              >
                Go to Client Dashboard
              </button>
            </div>
          ) : (
            <>
              {/* ITEM LIST */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {cartItems.length === 0 ? (
                  <div className="text-center py-12">
                    <p className="font-display font-semibold text-base text-ink mb-2">
                      Your cart is currently empty
                    </p>
                    <p className="font-body text-xs text-ink-muted mb-6">
                      Select a cloud hosting plan or register a domain to proceed.
                    </p>
                    <button onClick={closeCart} className="btn-primary text-xs h-9 px-4">
                      Browse Plans
                    </button>
                  </div>
                ) : (
                  cartItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-4 rounded-lg bg-neutral-surface border border-hairline relative"
                    >
                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="absolute top-3.5 right-3.5 text-ink-muted hover:text-crimson transition-colors"
                        aria-label="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>

                      <div className="pr-6">
                        <span className="text-[10px] font-mono font-bold uppercase text-crimson">
                          {item.billingCycle === 'annual' ? 'Annual (12 Months)' : 'Monthly Billing'}
                        </span>
                        <h4 className="font-display font-bold text-base text-ink mt-0.5">
                          {item.planName}
                        </h4>
                        {item.domain && (
                          <div className="text-xs font-mono text-ink-muted mt-1">
                            Domain: <strong className="text-ink">{item.domain}</strong>
                          </div>
                        )}
                        <div className="flex items-baseline gap-1 mt-3">
                          <span className="font-mono text-xs text-ink-muted">₹</span>
                          <span className="font-mono font-bold text-xl text-ink tabular-nums">
                            {item.billingCycle === 'annual' ? item.unitPrice * 12 : item.unitPrice}
                          </span>
                          <span className="font-mono text-[11px] text-ink-muted ml-1">
                            ({item.billingCycle === 'annual' ? `₹${item.unitPrice}/mo × 12` : 'billed monthly'})
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}

                {/* GSTIN INPUT */}
                {cartItems.length > 0 && (
                  <div className="pt-2">
                    <label className="block text-xs font-mono font-semibold text-ink mb-1">
                      Business GSTIN (Optional for Tax Credit)
                    </label>
                    <input
                      type="text"
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value.toUpperCase())}
                      placeholder="e.g. 27AABCP8841Q1ZP"
                      className="w-full px-3 py-2 rounded-md bg-white border border-hairline font-mono text-xs text-ink focus:outline-none focus:border-crimson"
                    />
                  </div>
                )}

                {/* COUPON CODE */}
                {cartItems.length > 0 && (
                  <div className="space-y-1.5">
                    <form onSubmit={handleApplyCoupon} className="flex gap-2">
                      <input
                        type="text"
                        value={coupon}
                        onChange={(e) => {
                          setCoupon(e.target.value.toUpperCase());
                          setCouponError(null);
                        }}
                        placeholder="Promo Code (e.g. NEURA20)"
                        className="flex-1 px-3 py-2 rounded-md bg-white border border-hairline font-mono text-xs uppercase text-ink focus:outline-none focus:border-crimson"
                      />
                      <button
                        type="submit"
                        className="btn-outline-hairline text-xs h-9 px-3 shrink-0"
                      >
                        Apply
                      </button>
                    </form>
                    {couponError && (
                      <p className="text-[11px] font-mono text-crimson">{couponError}</p>
                    )}
                    {couponApplied && couponData && (
                      <p className="text-[11px] font-mono text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Code <strong>{couponData.code}</strong> applied (-₹{couponData.discountAmount})
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* DRAWER FOOTER: TAX & CHECKOUT */}
              {cartItems.length > 0 && (
                <div className="p-6 border-t border-hairline bg-neutral-surface space-y-4">
                  {/* PRICE SUMMARY */}
                  <div className="space-y-1.5 text-xs font-mono text-ink">
                    <div className="flex justify-between">
                      <span className="text-ink-muted">Subtotal:</span>
                      <span className="font-semibold">₹{subtotal.toLocaleString('en-IN')}</span>
                    </div>
                    {couponApplied && (
                      <div className="flex justify-between text-success font-semibold">
                        <span>Discount ({couponData?.code}):</span>
                        <span>-₹{discount.toLocaleString('en-IN')}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-ink-muted">GST @ 18% (Itemized):</span>
                      <span className="font-semibold">₹{gst18.toLocaleString('en-IN')}</span>
                    </div>
                    <div className="border-t border-hairline pt-2 flex justify-between text-base font-display font-bold text-ink">
                      <span>Total:</span>
                      <span className="text-crimson font-mono text-xl">
                        ₹{grandTotal.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>

                  {/* CHECKOUT BUTTONS */}
                  <div className="space-y-2 pt-2">
                    <button
                      type="button"
                      onClick={handleProceedToCheckout}
                      className="btn-primary w-full text-center flex items-center justify-center gap-2"
                    >
                      <span>Proceed to Checkout</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={handleProceedToCheckout}
                      className="btn-secondary w-full text-xs text-center flex items-center justify-center gap-2 border-hairline"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>Instant UPI / RuPay / NetBanking</span>
                    </button>
                  </div>

                  <div className="text-center text-[11px] font-mono text-ink-muted flex items-center justify-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-success" />
                    <span>256-bit Encrypted • 30-Day Money-Back Guarantee</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
