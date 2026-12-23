'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShoppingBag,
  Check,
  ArrowRight,
  Cpu,
  HardDrive,
  Server,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PlanItem, ServiceCategory } from '@/lib/db';
import { useAppStore } from '@/lib/store';

export default function CustomerPurchasePage() {
  const router = useRouter();
  const billingCycle = useAppStore((s) => s.billingCycle);
  const setBillingCycle = useAppStore((s) => s.setBillingCycle);
  const addToCart = useAppStore((s) => s.addToCart);
  const closeCart = useAppStore((s) => s.closeCart);
  const cartItems = useAppStore((s) => s.cartItems);

  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [loading, setLoading] = useState(true);
  const [addedId, setAddedId] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetch('/api/plans'), fetch('/api/categories')])
      .then(async ([pRes, cRes]) => {
        const [pData, cData] = await Promise.all([pRes.json(), cRes.json()]);
        if (pData.success) {
          setPlans((pData.plans || []).filter((p: PlanItem) => p.isActive));
        }
        if (cData.success) {
          setCategories(cData.categories || []);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filteredPlans = plans.filter(
    (p) => activeCategory === 'all' || p.category.toLowerCase() === activeCategory.toLowerCase()
  );

  const handleOrderPlan = (plan: PlanItem, goToCheckout = false) => {
    const cycle = plan.billingInterval === 'one-time' ? 'monthly' : billingCycle;
    const unitPrice =
      cycle === 'annual'
        ? plan.priceAnnualMonthly || Math.round(plan.priceMonthly * 0.8)
        : plan.priceMonthly;

    addToCart({
      planId: plan.id,
      planName: plan.name,
      billingCycle: cycle,
      unitPrice,
      addOns: {
        dedicatedIP: false,
        prioritySupport: false,
      },
    });
    closeCart(); // The portal has its own checkout button instead of the storefront cart drawer.
    setAddedId(plan.id);
    setTimeout(() => setAddedId(null), 2000);

    if (goToCheckout) {
      router.push('/checkout');
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>PRODUCT CATALOG</span>
          </div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight">
            Order &amp; Purchase Services
          </h1>
          <p className="font-body text-xs text-ink-muted mt-0.5">
            Select a cloud hosting, VPS, or dedicated server plan and proceed to GST-compliant checkout.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Billing Cycle Toggle */}
          <div className="inline-flex rounded-lg bg-white border border-hairline p-1 font-mono text-xs">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                billingCycle === 'monthly' ? 'bg-crimson text-white' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors ${
                billingCycle === 'annual' ? 'bg-crimson text-white' : 'text-ink-muted hover:text-ink'
              }`}
            >
              Annual (Save ~20%)
            </button>
          </div>

          <Link href="/checkout" className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5">
            <span>Checkout ({cartItems.length})</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* CATEGORY TABS */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`px-3.5 py-1.5 rounded-full font-mono text-xs font-semibold border transition-colors ${
            activeCategory === 'all'
              ? 'bg-ink text-white border-ink'
              : 'bg-white text-ink-muted border-hairline hover:border-crimson hover:text-crimson'
          }`}
        >
          All Services ({plans.length})
        </button>
        {categories.map((cat) => {
          const count = plans.filter((p) => p.category.toLowerCase() === cat.slug.toLowerCase()).length;
          if (count === 0) return null;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setActiveCategory(cat.slug)}
              className={`px-3.5 py-1.5 rounded-full font-mono text-xs font-semibold border transition-colors ${
                activeCategory === cat.slug
                  ? 'bg-ink text-white border-ink'
                  : 'bg-white text-ink-muted border-hairline hover:border-crimson hover:text-crimson'
              }`}
            >
              {cat.name} ({count})
            </button>
          );
        })}
      </div>

      {/* PRODUCTS GRID */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card-clean p-6 bg-white border border-hairline rounded-2xl h-64 animate-pulse" />
          ))}
        </div>
      ) : filteredPlans.length === 0 ? (
        <div className="card-clean p-10 bg-white border border-hairline rounded-2xl text-center space-y-2">
          <Server className="w-8 h-8 text-ink-muted mx-auto" />
          <div className="font-display font-bold text-ink">No active plans match this category</div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredPlans.map((plan) => {
            const displayPrice =
              billingCycle === 'annual' && plan.billingInterval !== 'one-time'
                ? plan.priceAnnualMonthly || Math.round(plan.priceMonthly * 0.8)
                : plan.priceMonthly;

            return (
              <div
                key={plan.id}
                className="card-clean p-6 bg-white border border-hairline rounded-2xl flex flex-col justify-between space-y-5 hover:border-crimson/50 transition-all shadow-xs"
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono font-bold uppercase text-crimson bg-crimson-tint px-2 py-0.5 rounded">
                        {plan.category}
                      </span>
                      <h2 className="font-display font-bold text-lg text-ink mt-2">{plan.name}</h2>
                    </div>
                    {plan.badge && (
                      <span className="text-[10px] font-mono font-semibold text-ink-muted border border-hairline px-2 py-0.5 rounded-full shrink-0">
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  <div className="flex items-baseline gap-1 font-mono">
                    <span className="font-display font-black text-3xl text-ink">
                      ₹{displayPrice.toLocaleString('en-IN')}
                    </span>
                    <span className="text-xs text-ink-muted">{plan.billingInterval === 'one-time' ? 'one-time' : '/mo'}</span>
                    {billingCycle === 'annual' && plan.billingInterval !== 'one-time' && (
                      <span className="text-[10px] text-emerald-700 font-bold ml-1.5">Billed annually</span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-neutral-surface border border-hairline font-mono text-[11px]">
                    <div className="flex items-center gap-1.5 truncate">
                      <Cpu className="w-3.5 h-3.5 text-crimson shrink-0" />
                      <span className="truncate">{plan.cores}</span>
                    </div>
                    <div className="flex items-center gap-1.5 truncate">
                      <Sparkles className="w-3.5 h-3.5 text-crimson shrink-0" />
                      <span className="truncate">{plan.ram}</span>
                    </div>
                    <div className="flex items-center gap-1.5 truncate col-span-2">
                      <HardDrive className="w-3.5 h-3.5 text-crimson shrink-0" />
                      <span className="truncate">{plan.storage} • {plan.bandwidth}</span>
                    </div>
                  </div>

                  <ul className="space-y-1.5 text-xs font-body text-ink-muted">
                    {(plan.features || []).slice(0, 4).map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3 border-t border-hairline flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOrderPlan(plan, false)}
                    className="btn-secondary text-xs py-2 px-3 flex-1 font-semibold"
                  >
                    {addedId === plan.id ? 'Added to Cart ✓' : 'Add to Cart'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOrderPlan(plan, true)}
                    className="btn-primary text-xs py-2 px-3 flex-1 flex items-center justify-center gap-1"
                  >
                    <span>Buy Now</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="p-4 rounded-xl bg-white border border-hairline flex items-center gap-3 font-mono text-xs text-ink-muted">
        <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
        <span>All orders include 18% GST Tax Invoices and are set up by our team once payment is verified.</span>
      </div>
    </div>
  );
}

