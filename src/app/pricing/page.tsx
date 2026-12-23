'use client';

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import { Check, ShieldCheck, ArrowRight, Server } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { PlanItem, ServiceCategory } from '@/lib/db';
import { annualSavingLabel } from '@/lib/plan-savings';

export default function PricingPage() {
  const billingCycle = useAppStore((s) => s.billingCycle);
  const setBillingCycle = useAppStore((s) => s.setBillingCycle);
  const addToCart = useAppStore((s) => s.addToCart);

  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const catParam = new URLSearchParams(window.location.search).get('category');
      if (catParam) setActiveCategory(catParam.toLowerCase());
    }

    Promise.all([fetch('/api/plans'), fetch('/api/categories')])
      .then(async ([pRes, cRes]) => {
        const [pData, cData] = await Promise.all([pRes.json(), cRes.json()]);
        if (pData.success && Array.isArray(pData.plans)) {
          setPlans((pData.plans as PlanItem[]).filter((p) => p.isActive));
        }
        if (cData.success && Array.isArray(cData.categories)) {
          setCategories(cData.categories);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const visiblePlans = plans.filter(
    (p) => activeCategory === 'all' || p.category.toLowerCase() === activeCategory.toLowerCase()
  );

  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HEADER SECTION */}
      <section className="py-20 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-3xl mx-auto text-center">
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-3">
            Plans &amp; Transparent Billing
          </div>
          <h1 className="font-display font-bold text-4xl sm:text-5xl text-ink tracking-tight mb-4 leading-tight">
            Predictable plans with zero renewal surprises
          </h1>
          <p className="font-body text-base sm:text-lg text-ink-muted leading-relaxed mb-8 max-w-xl mx-auto">
            All plans billed in INR with clear renewal pricing and itemized 18% GST tax invoices issued instantly.
          </p>

          <div className="inline-flex items-center p-1 rounded-md bg-neutral-surface border border-hairline shadow-xs">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-4 py-2 rounded text-sm font-medium transition-all ${
                billingCycle === 'monthly'
                  ? 'bg-ink text-white shadow-xs'
                  : 'text-ink hover:text-crimson'
              }`}
            >
              Monthly billing
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              className={`px-4 py-2 rounded text-sm font-medium transition-all flex items-center gap-1.5 ${
                billingCycle === 'annual'
                  ? 'bg-crimson text-white shadow-xs'
                  : 'text-ink hover:text-crimson'
              }`}
            >
              <span>Annual billing</span>
              {annualSavingLabel(plans) && <span className="px-1.5 py-0.5 rounded bg-white text-crimson font-mono text-[10px] font-bold">{annualSavingLabel(plans)}</span>}
            </button>
          </div>
        </div>
      </section>

      {/* MASTER PRICING TABLE */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface">
        <div className="max-w-site mx-auto space-y-6">
          {/* Dynamic Category Tabs */}
          {!loading && plans.length > 0 && (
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
                    key={cat.id || cat.slug}
                    type="button"
                    onClick={() => setActiveCategory(cat.slug.toLowerCase())}
                    className={`px-3.5 py-1.5 rounded-full font-mono text-xs font-semibold border transition-colors ${
                      activeCategory === cat.slug.toLowerCase()
                        ? 'bg-crimson text-white border-crimson'
                        : 'bg-white text-ink-muted border-hairline hover:border-crimson hover:text-crimson'
                    }`}
                  >
                    {cat.name} ({count})
                  </button>
                );
              })}
            </div>
          )}

          <div className="card-clean bg-white overflow-hidden shadow-card">
            <div className="p-6 border-b border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display font-bold text-xl text-ink">
                  Service &amp; Hardware Allocation Master Matrix
                </h2>
                <p className="text-xs text-ink-muted mt-1">
                  Compare processor allocations, RAM, NVMe storage, and deliverables across all active tiers.
                </p>
              </div>
              <span className="text-xs font-mono text-ink-muted">
                Prices in INR &bull; 18% GST applicable
              </span>
            </div>

            {loading ? (
              <div className="p-8 text-xs font-mono text-ink-muted">Loading live service catalog...</div>
            ) : visiblePlans.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <Server className="w-8 h-8 text-crimson mx-auto" />
                <div className="font-display font-bold text-base text-ink">
                  No active services found in this category
                </div>
                <p className="text-xs text-ink-muted">
                  Select another category or contact sales for bespoke provisioning.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-body text-xs border-collapse">
                  <thead>
                    <tr className="bg-neutral-surface border-b border-hairline font-mono font-semibold uppercase text-[11px] text-ink-muted tracking-wider">
                      <th className="py-3.5 px-6">Plan &amp; Category</th>
                      <th className="py-3.5 px-6">Memory / Spec</th>
                      <th className="py-3.5 px-6">Storage / Warranty</th>
                      <th className="py-3.5 px-6">Compute &amp; Network</th>
                      <th className="py-3.5 px-6">Pricing</th>
                      <th className="py-3.5 px-6 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {visiblePlans.map((prod) => {
                      const isOneTime = prod.billingInterval === 'one-time';
                      const price = isOneTime
                        ? prod.priceMonthly
                        : billingCycle === 'annual'
                        ? prod.priceAnnualMonthly || Math.round(prod.priceMonthly * 0.8)
                        : prod.priceMonthly;
                      const popular = Boolean(prod.badge?.toLowerCase().includes('popular'));

                      return (
                        <tr key={prod.id} className="hover:bg-neutral-surface/60 transition-colors">
                          <td className="py-4 px-6">
                            <div className="font-display font-bold text-sm text-ink flex items-center gap-2 flex-wrap">
                              <span>{prod.name}</span>
                              {prod.badge && (
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                                    popular ? 'bg-crimson-tint text-crimson' : 'bg-neutral-surface text-ink-muted border border-hairline'
                                  }`}
                                >
                                  {prod.badge}
                                </span>
                              )}
                            </div>
                            <span className="block font-mono text-[11px] text-ink-muted uppercase mt-0.5">
                              {prod.category}
                            </span>
                          </td>
                          <td className="py-4 px-6 font-mono font-medium text-ink">{prod.ram || '—'}</td>
                          <td className="py-4 px-6 font-mono font-medium text-ink">{prod.storage || '—'}</td>
                          <td className="py-4 px-6 text-ink-muted font-body">
                            {[prod.cores, prod.bandwidth].filter(Boolean).join(' • ') || prod.suitableFor || 'Production Ready'}
                          </td>
                          <td className="py-4 px-6">
                            <div className="flex items-baseline gap-0.5">
                              <span className="font-mono text-xs text-ink-muted">₹</span>
                              <span className="font-mono font-bold text-base text-ink tabular-nums">
                                {price.toLocaleString('en-IN')}
                              </span>
                              <span className="text-ink-muted text-[11px]">
                                {isOneTime ? ' one-time' : '/mo'}
                              </span>
                            </div>
                            <span className="text-[10px] font-mono text-ink-subtle block">
                              {isOneTime ? 'one-time charge' : billingCycle === 'annual' ? 'billed annually' : 'billed monthly'}
                            </span>
                          </td>
                          <td className="py-4 px-6 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                addToCart({
                                  planId: prod.id,
                                  planName: `${prod.name} (${prod.category.toUpperCase()})`,
                                  billingCycle: isOneTime ? 'monthly' : billingCycle,
                                  unitPrice: price,
                                  addOns: {},
                                })
                              }
                              className={`h-9 px-4 rounded-md text-xs font-semibold transition-all inline-flex items-center gap-1.5 ${
                                popular ? 'btn-primary' : 'btn-outline-hairline'
                              }`}
                            >
                              <span>Deploy</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* TRUST REASSURANCE */}
      <section className="py-16 bg-white border-b border-hairline">
        <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center sm:text-left">
            <div className="flex items-start gap-4">
              <div className="p-2.5 rounded-lg bg-neutral-surface border border-hairline text-crimson shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-ink mb-1">Price-Lock Guarantee</h3>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Published renewal rates stay consistent without surprise first-year price hikes.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="p-2.5 rounded-lg bg-neutral-surface border border-hairline text-crimson shrink-0">
                <Server className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-ink mb-1">100% Enterprise NVMe</h3>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Samsung Gen4 NVMe RAID arrays across Mumbai BOM-1 and Bengaluru BLR-1 data centers.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <div className="p-2.5 rounded-lg bg-neutral-surface border border-hairline text-crimson shrink-0">
                <Check className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-ink mb-1">Instant B2B Tax Invoices</h3>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Enter your company GSTIN during checkout to receive compliant 18% GST tax invoices.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
      <CartDrawer />
    </div>
  );
}
