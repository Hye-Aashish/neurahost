'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ArrowRight, Server, Cpu, HardDrive, Network } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { PlanItem, ServiceCategory } from '@/lib/db';
import { annualSavingLabel } from '@/lib/plan-savings';

export default function ProductCharacters() {
  const billingCycle = useAppStore((s) => s.billingCycle);
  const setBillingCycle = useAppStore((s) => s.setBillingCycle);
  const addToCart = useAppStore((s) => s.addToCart);

  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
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

  const filteredPlans = plans.filter(
    (p) => activeCategory === 'all' || p.category.toLowerCase() === activeCategory.toLowerCase()
  );

  const comparisonPlans = filteredPlans.slice(0, 4);

  return (
    <section id="products" className="py-24 bg-neutral-surface border-b border-hairline">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
        {/* SECTION HEADER & BILLING TOGGLE */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-6">
          <div className="max-w-2xl">
            <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-2">
              Live Infrastructure Catalog
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-ink tracking-tight mb-3">
              Transparent hosting plans and pricing.
            </h2>
            <p className="font-body text-base sm:text-lg text-ink-muted">
              Choose any active hosting tier, cloud compute node, or digital add-on. Prices exclude 18% GST, which is itemized on your tax invoice.
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-md bg-white border border-hairline shadow-sm self-start md:self-auto">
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
              <span>Annual{annualSavingLabel(plans) && ` (${annualSavingLabel(plans)})`}</span>
            </button>
          </div>
        </div>

        {/* DYNAMIC CATEGORY FILTER PILLS */}
        {!loading && plans.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-10">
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
                  onClick={() => setActiveCategory(cat.slug)}
                  className={`px-3.5 py-1.5 rounded-full font-mono text-xs font-semibold border transition-colors ${
                    activeCategory === cat.slug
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

        {/* LIVE PLAN CARDS */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 mb-20">
            {[1, 2, 3, 4].map((idx) => (
              <div key={idx} className="card-clean h-96 bg-white border border-hairline animate-pulse" />
            ))}
          </div>
        ) : filteredPlans.length === 0 ? (
          <div className="card-clean p-10 bg-white border border-hairline text-center mb-16">
            <Server className="w-8 h-8 text-crimson mx-auto mb-3" />
            <h3 className="font-display font-bold text-xl text-ink mb-2">
              No active plans available right now
            </h3>
            <p className="text-sm text-ink-muted mb-4">
              Please select another service category or contact our sales team for custom plans.
            </p>
            <Link href="/contact" className="btn-primary text-xs px-5 py-2.5 inline-flex items-center gap-1.5">
              <span>Contact Sales</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 mb-20">
            {filteredPlans.map((plan) => {
              const isOneTime = plan.billingInterval === 'one-time';
              const price = isOneTime
                ? plan.priceMonthly
                : billingCycle === 'annual'
                ? plan.priceAnnualMonthly || Math.round(plan.priceMonthly * 0.8)
                : plan.priceMonthly;
              const isPopular = Boolean(plan.badge?.toLowerCase().includes('popular'));

              return (
                <div
                  key={plan.id}
                  className={`card-clean flex flex-col justify-between relative bg-white overflow-hidden transition-all duration-200 ${
                    isPopular
                      ? 'border-crimson ring-1 ring-crimson shadow-card-hover'
                      : 'border-hairline'
                  }`}
                >
                  {plan.badge && (
                    <div
                      className={`px-6 py-2 border-b flex items-center justify-between ${
                        isPopular ? 'bg-crimson-tint border-crimson/20' : 'bg-neutral-surface border-hairline'
                      }`}
                    >
                      <span
                        className={`font-mono text-xs font-bold uppercase tracking-wider ${
                          isPopular ? 'text-crimson' : 'text-ink'
                        }`}
                      >
                        {plan.badge}
                      </span>
                      <span className="text-[11px] font-mono text-ink-muted uppercase">
                        {plan.category}
                      </span>
                    </div>
                  )}

                  <div className="p-6">
                    <span className="text-[11px] font-mono font-semibold text-ink-muted uppercase tracking-wider block mb-1">
                      {plan.category.toUpperCase()}
                    </span>
                    <h3 className="font-display font-bold text-xl text-ink mb-2">
                      {plan.name}
                    </h3>
                    <p className="text-xs text-ink-muted leading-relaxed mb-5 min-h-[42px]">
                      {plan.suitableFor || 'Managed enterprise-ready service tier.'}
                    </p>

                    <div className="pb-5 border-b border-hairline mb-5">
                      <div className="flex items-baseline gap-1">
                        <span className="font-mono text-base font-medium text-ink-muted">₹</span>
                        <span className="font-mono font-bold text-4xl text-ink tabular-nums">
                          {price.toLocaleString('en-IN')}
                        </span>
                        <span className="font-body text-xs text-ink-muted">
                          {isOneTime ? ' one-time' : '/ month'}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-ink-subtle block mt-1">
                        +18% GST (Input Tax Credit eligible)
                      </span>
                    </div>

                    <div className="space-y-2.5 mb-6 text-xs font-body text-ink">
                      <span className="font-mono text-[11px] text-ink-muted uppercase tracking-wider block font-semibold">
                        Key Specifications
                      </span>
                      {plan.cores && (
                        <div className="flex items-start gap-2 font-mono text-[11px] text-ink-muted">
                          <Cpu className="w-3.5 h-3.5 text-crimson shrink-0 mt-0.5" />
                          <span>{plan.cores} &bull; {plan.ram}</span>
                        </div>
                      )}
                      {plan.storage && (
                        <div className="flex items-start gap-2 font-mono text-[11px] text-ink-muted">
                          <HardDrive className="w-3.5 h-3.5 text-crimson shrink-0 mt-0.5" />
                          <span>{plan.storage}</span>
                        </div>
                      )}
                      {(plan.features || []).slice(0, 4).map((feat, i) => (
                        <div key={i} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 text-success shrink-0 mt-0.5 stroke-[2]" />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-6 pt-0">
                    <button
                      type="button"
                      onClick={() =>
                        addToCart({
                          planId: plan.id,
                          planName: plan.name,
                          billingCycle: isOneTime ? 'monthly' : billingCycle,
                          unitPrice: price,
                          addOns: {},
                        })
                      }
                      className={`w-full h-11 rounded-md text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                        isPopular ? 'btn-primary' : 'btn-secondary border-hairline'
                      }`}
                    >
                      <span>Configure &amp; Deploy</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* DYNAMIC HARDWARE & SERVICE COMPARISON MATRIX */}
        {comparisonPlans.length > 0 && (
          <div className="mt-16 bg-white border border-hairline rounded-xl overflow-hidden shadow-card">
            <div className="p-6 sm:p-8 border-b border-hairline bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[11px] font-mono font-semibold text-crimson uppercase tracking-wider block mb-1">
                  Specifications Matrix
                </span>
                <h3 className="font-display font-bold text-2xl text-ink tracking-tight">
                  Hardware &amp; Deliverable Comparison
                </h3>
                <p className="text-xs sm:text-sm text-ink-muted mt-1">
                  Side-by-side comparison of CPU, memory, NVMe storage, and bandwidth across selected plans.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead className="bg-white border-b border-hairline">
                  <tr>
                    <th className="py-4 px-6 text-xs font-mono font-semibold uppercase tracking-wider text-ink-muted w-48">
                      Specification
                    </th>
                    {comparisonPlans.map((p) => {
                      const unit =
                        p.billingInterval === 'one-time'
                          ? p.priceMonthly
                          : billingCycle === 'annual'
                          ? p.priceAnnualMonthly || Math.round(p.priceMonthly * 0.8)
                          : p.priceMonthly;
                      return (
                        <th key={p.id} className="py-4 px-4">
                          <div className="font-display font-bold text-sm text-ink">{p.name}</div>
                          <div className="font-mono text-xs text-crimson font-semibold mt-0.5">
                            ₹{unit.toLocaleString('en-IN')}
                            <span className="text-[10px] text-ink-muted">
                              {p.billingInterval === 'one-time' ? ' one-time' : '/mo'}
                            </span>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline text-xs">
                  <tr>
                    <td className="py-3.5 px-6 font-medium text-ink">Category</td>
                    {comparisonPlans.map((p) => (
                      <td key={p.id} className="py-3.5 px-4 font-mono uppercase text-ink-muted">
                        {p.category}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-6 font-medium text-ink">Compute / Scope</td>
                    {comparisonPlans.map((p) => (
                      <td key={p.id} className="py-3.5 px-4 text-ink-muted">
                        {p.cores || 'Standard'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-6 font-medium text-ink">Memory / Spec</td>
                    {comparisonPlans.map((p) => (
                      <td key={p.id} className="py-3.5 px-4 text-ink-muted">
                        {p.ram || 'Included'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-6 font-medium text-ink">Storage / Security</td>
                    {comparisonPlans.map((p) => (
                      <td key={p.id} className="py-3.5 px-4 text-ink-muted">
                        {p.storage || 'Enterprise Grade'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="py-3.5 px-6 font-medium text-ink">Network / SLA</td>
                    {comparisonPlans.map((p) => (
                      <td key={p.id} className="py-3.5 px-4 text-ink-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <Network className="w-3.5 h-3.5 text-crimson shrink-0" />
                          <span>{p.bandwidth || '24/7 NOC Support'}</span>
                        </span>
                      </td>
                    ))}
                  </tr>
                  <tr className="bg-neutral-surface/60">
                    <td className="py-4 px-6 font-mono text-ink-muted">18% GST Tax Invoice Included</td>
                    {comparisonPlans.map((p) => {
                      const unit =
                        p.billingInterval === 'one-time'
                          ? p.priceMonthly
                          : billingCycle === 'annual'
                          ? p.priceAnnualMonthly || Math.round(p.priceMonthly * 0.8)
                          : p.priceMonthly;
                      return (
                        <td key={p.id} className="py-4 px-4">
                          <button
                            type="button"
                            onClick={() =>
                              addToCart({
                                planId: p.id,
                                planName: p.name,
                                billingCycle: p.billingInterval === 'one-time' ? 'monthly' : billingCycle,
                                unitPrice: unit,
                                addOns: {},
                              })
                            }
                            className="btn-secondary h-9 px-3 text-xs w-full justify-center"
                          >
                            Select {p.name}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
