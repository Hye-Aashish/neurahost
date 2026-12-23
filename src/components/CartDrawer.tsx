'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { X, Trash2, ShieldCheck, ArrowRight, CheckCircle2, QrCode } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { useCartTotals } from '@/lib/use-cart-totals';
import { cycleLabel, cycleMonths } from '@/lib/billing-cycle';

export default function CartDrawer() {
  const router = useRouter();
  const isCartOpen = useAppStore((s) => s.isCartOpen);
  const closeCart = useAppStore((s) => s.closeCart);
  const removeFromCart = useAppStore((s) => s.removeFromCart);
  const gstin = useAppStore((s) => s.gstin);
  const setGstin = useAppStore((s) => s.setGstin);
  const [coupon, setCoupon] = useState('');
  const { cartItems, subtotal, discount, gst18, grandTotal, couponCode, couponError, applyCoupon } = useCartTotals();

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (coupon.trim()) applyCoupon(coupon);
  };

  const handleProceedToCheckout = () => {
    closeCart();
    router.push('/checkout');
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
                          {cycleLabel(item.billingCycle)}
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
                            {(item.unitPrice * cycleMonths(item.billingCycle)).toLocaleString('en-IN')}
                          </span>
                          <span className="font-mono text-[11px] text-ink-muted ml-1">
                            ({item.billingCycle === 'monthly' ? 'billed monthly' : `₹${item.unitPrice}/mo × ${cycleMonths(item.billingCycle)}`})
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
                        onChange={(e) => setCoupon(e.target.value.toUpperCase())}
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
                    {couponCode && (
                      <p className="text-[11px] font-mono text-emerald-600 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Code <strong>{couponCode}</strong> applied (-₹{discount.toLocaleString('en-IN')})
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
                    {couponCode && (
                      <div className="flex justify-between text-success font-semibold">
                        <span>Discount ({couponCode}):</span>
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
        </div>
      </div>
    </div>
  );
}
