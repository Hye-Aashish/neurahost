'use client';

import React, { useState } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import Link from 'next/link';
import { Trash2, ArrowRight, ShieldCheck, ShoppingBag, CheckCircle2, Lock, Tag } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export default function FullCartPage() {
  const cartItems = useAppStore((s) => s.cartItems);
  const removeFromCart = useAppStore((s) => s.removeFromCart);
  const clearCart = useAppStore((s) => s.clearCart);

  const [gstin, setGstin] = useState('');
  const [coupon, setCoupon] = useState('');
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponError, setCouponError] = useState<string | null>(null);

  const subtotal = cartItems.reduce((acc, item) => {
    const factor = item.billingCycle === 'annual' ? 12 : 1;
    return acc + item.unitPrice * factor;
  }, 0);

  const discount = couponApplied ? couponDiscount : 0;
  const taxable = Math.max(0, subtotal - discount);
  const gst18 = Math.round(taxable * 0.18);
  const grandTotal = taxable + gst18;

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
        setCouponDiscount(Number(data.discountAmount) || 0);
      } else {
        setCouponApplied(false);
        setCouponDiscount(0);
        setCouponError(data.error || 'Invalid or expired coupon code');
      }
    } catch {
      setCouponError('Unable to validate coupon right now');
    }
  };

  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HEADER SECTION */}
      <section className="py-16 md:py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-5xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono text-ink-muted mb-4">
            <span className="w-2 h-2 rounded-full bg-crimson" />
            <span>Secure Checkout &bull; 18% GST Invoicing</span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl text-ink tracking-tight">
              Review your infrastructure order
            </h1>
            <span className="px-3 py-1 rounded-full bg-crimson-tint text-crimson font-mono text-xs font-semibold border border-crimson/20">
              {cartItems.length} {cartItems.length === 1 ? 'item selected' : 'items selected'}
            </span>
          </div>
          <p className="font-body text-sm text-ink-muted mt-2">
            All plans billed in INR. Itemized B2B tax invoices with company GSTIN issued instantly.
          </p>
        </div>
      </section>

      {/* CART CONTENT */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface">
        <div className="max-w-5xl mx-auto">
          {cartItems.length === 0 ? (
            <div className="card-clean p-12 bg-white border border-hairline text-center max-w-lg mx-auto rounded-lg shadow-sm">
              <ShoppingBag className="w-12 h-12 text-ink-muted mx-auto mb-4" />
              <h2 className="font-display font-bold text-xl text-ink mb-2">
                Your cart is currently empty
              </h2>
              <p className="font-body text-sm text-ink-muted mb-6">
                Explore our high-performance NVMe cloud hosting, WordPress, or bare-metal servers.
              </p>
              <Link href="/pricing" className="btn-primary">
                <span>Explore Hosting Plans</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* CART ITEMS LIST */}
              <div className="lg:col-span-7 space-y-4">
                {cartItems.map((item) => (
                  <div
                    key={item.id}
                    className="card-clean p-6 bg-white border border-hairline rounded-lg shadow-xs flex items-start justify-between gap-4"
                  >
                    <div>
                      <span className="text-[11px] font-mono font-semibold text-crimson uppercase tracking-wider block mb-1">
                        {item.billingCycle === 'annual' ? 'Annual Billing (12 Months)' : 'Monthly Billing'}
                      </span>
                      <h3 className="font-display font-bold text-lg text-ink">
                        {item.planName}
                      </h3>
                      {item.domain && (
                        <div className="text-xs font-mono text-ink-muted mt-1 flex items-center gap-1.5">
                          <span>Attached Domain:</span>
                          <strong className="text-ink">{item.domain}</strong>
                        </div>
                      )}
                      <div className="flex items-baseline gap-1 mt-3">
                        <span className="font-mono text-xs text-ink-muted">₹</span>
                        <span className="font-mono font-bold text-2xl text-ink tabular-nums">
                          {(item.billingCycle === 'annual' ? item.unitPrice * 12 : item.unitPrice).toLocaleString('en-IN')}
                        </span>
                        <span className="font-mono text-xs text-ink-muted ml-1">
                          ({item.billingCycle === 'annual' ? `₹${item.unitPrice.toLocaleString('en-IN')}/mo × 12` : 'monthly'})
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => removeFromCart(item.id)}
                      className="p-2 text-ink-muted hover:text-crimson transition-colors rounded-md hover:bg-neutral-surface"
                      aria-label="Remove item"
                      title="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {/* GSTIN INPUT */}
                <div className="card-clean p-6 bg-white border border-hairline rounded-lg shadow-xs">
                  <h4 className="font-display font-bold text-sm text-ink mb-1">
                    Company GSTIN (For 18% Input Tax Credit)
                  </h4>
                  <p className="text-xs text-ink-muted mb-3">
                    Claim full input tax credit on your monthly GSTR-2B.
                  </p>
                  <input
                    type="text"
                    value={gstin}
                    onChange={(e) => setGstin(e.target.value.toUpperCase())}
                    placeholder="e.g. 27AABCN1234F1Z8"
                    className="w-full h-11 px-3.5 rounded-md border border-hairline bg-white text-xs font-mono text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson"
                  />
                  <span className="text-[11px] font-mono text-ink-muted block mt-2">
                    Valid Indian GST format: 15 alphanumeric characters.
                  </span>
                </div>
              </div>

              {/* ORDER SUMMARY */}
              <div className="lg:col-span-5 card-clean p-6 sm:p-8 bg-white border border-hairline rounded-lg shadow-card space-y-6">
                <h3 className="font-display font-bold text-lg text-ink pb-4 border-b border-hairline">
                  Order Summary
                </h3>

                {/* COUPON */}
                <form onSubmit={handleApplyCoupon} className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-ink-muted absolute left-3 top-3.5" />
                    <input
                      type="text"
                      value={coupon}
                      onChange={(e) => {
                        setCoupon(e.target.value);
                        setCouponError(null);
                      }}
                      placeholder="Promo code (e.g. NEURA20)"
                      className="w-full h-10 pl-8 pr-3 rounded-md border border-hairline bg-white text-xs font-mono text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson uppercase"
                    />
                  </div>
                  <button type="submit" className="btn-secondary h-10 px-4 text-xs font-semibold shrink-0">
                    Apply
                  </button>
                </form>
                {couponError && (
                  <p className="text-[11px] font-mono text-crimson">{couponError}</p>
                )}

                <div className="space-y-3 font-mono text-xs text-ink pt-2">
                  <div className="flex justify-between">
                    <span className="text-ink-muted">Subtotal:</span>
                    <span className="font-semibold">₹{subtotal.toLocaleString('en-IN')}</span>
                  </div>
                  {couponApplied && (
                    <div className="flex justify-between text-success font-semibold">
                      <span>Promo Discount ({coupon.toUpperCase()}):</span>
                      <span>-₹{discount.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-ink-muted">CGST (9%) + SGST (9%):</span>
                    <span className="font-semibold">₹{gst18.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="border-t border-hairline pt-3 flex justify-between items-baseline text-ink">
                    <span className="font-display font-bold text-base">Grand Total:</span>
                    <span className="text-crimson font-mono text-2xl font-bold tabular-nums">
                      ₹{grandTotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <Link
                  href="/checkout"
                  className="btn-primary w-full h-12 text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <span>Proceed to Payment</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <div className="text-center text-xs font-mono text-ink-muted flex items-center justify-center gap-1.5 pt-2 border-t border-hairline">
                  <ShieldCheck className="w-4 h-4 text-success" />
                  <span>30-Day Unconditional Money-Back Guarantee</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <Footer />
    </div>
  );
}
