'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  Cpu,
  HardDrive,
  Layers,
  Network,
  Server
} from 'lucide-react';
import { PlanItem, ServiceCategory } from '@/lib/db';
import { annualSavingLabel } from '@/lib/plan-savings';
import { useAppStore } from '@/lib/store';

interface DynamicCategoryPlansProps {
  categorySlug: string;
  eyebrow: string;
  heading: string;
  subtitle: string;
  ctaLabel?: string;
  extraFeature?: string;
  specHeading?: string;
}

export default function DynamicCategoryPlans({
  categorySlug,
  eyebrow,
  heading,
  subtitle,
  ctaLabel = 'Deploy',
  extraFeature,
  specHeading = 'Included Specifications:',
}: DynamicCategoryPlansProps) {
  const billingCycle = useAppStore((s) => s.billingCycle);
  const setBillingCycle = useAppStore((s) => s.setBillingCycle);
  const addToCart = useAppStore((s) => s.addToCart);

  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [categoryInfo, setCategoryInfo] = useState<ServiceCategory | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([fetch('/api/plans'), fetch('/api/categories')])
      .then(async ([pRes, cRes]) => {
        const [pData, cData] = await Promise.all([pRes.json(), cRes.json()]);
        if (!active) return;

        if (pData.success && Array.isArray(pData.plans)) {
          const matching = (pData.plans as PlanItem[]).filter(
            (p) => p.isActive && p.category.toLowerCase() === categorySlug.toLowerCase()
          );
          setPlans(matching);
        }
        if (cData.success && Array.isArray(cData.categories)) {
          const cat = (cData.categories as ServiceCategory[]).find(
            (c) => c.slug.toLowerCase() === categorySlug.toLowerCase()
          );
          if (cat) setCategoryInfo(cat);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [categorySlug]);

  const gridCols =
    plans.length === 1
      ? 'grid-cols-1 max-w-xl mx-auto'
      : plans.length === 2
      ? 'grid-cols-1 md:grid-cols-2'
      : plans.length === 4
      ? 'grid-cols-1 md:grid-cols-2 lg:grid-cols-4'
      : 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3';

  return (
    <section id="plans" className="py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface">
      <div className="max-w-site mx-auto">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-14 gap-6">
          <div>
            <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-2">
              {categoryInfo?.name || eyebrow}
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-ink tracking-tight">
              {heading}
            </h2>
            <p className="font-body text-base text-ink-muted mt-2">
              {categoryInfo?.description || subtitle}
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-md bg-white border border-hairline shadow-xs shrink-0">
            <button
              type="button"
              onClick={() => setBillingCycle('monthly')}
              className={`px-4 py-2 rounded text-xs font-medium transition-all ${
                billingCycle === 'monthly' ? 'bg-ink text-white shadow-xs' : 'text-ink hover:text-crimson'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle('annual')}
              className={`px-4 py-2 rounded text-xs font-medium transition-all flex items-center gap-1.5 ${
                billingCycle === 'annual' ? 'bg-crimson text-white shadow-xs' : 'text-ink hover:text-crimson'
              }`}
            >
              <span>Annual</span>
              {annualSavingLabel(plans) && <span className="px-1.5 py-0.5 rounded bg-white text-crimson font-mono text-[9px] font-bold">{annualSavingLabel(plans)}</span>}
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="card-clean h-96 bg-white border border-hairline rounded-lg animate-pulse" />
            ))}
          </div>
        ) : plans.length === 0 ? (
          <div className="card-clean bg-white border border-hairline rounded-xl p-10 text-center max-w-2xl mx-auto">
            <Server className="w-8 h-8 text-crimson mx-auto mb-3" />
            <h3 className="font-display font-bold text-xl text-ink mb-2">
              No active plans currently published in this category
            </h3>
            <p className="font-body text-sm text-ink-muted mb-6">
              Administrators manage active plans and rates live from the catalog. Explore all currently available plans or reach out for custom provisioning.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link href="/pricing" className="btn-primary text-xs px-5 py-2.5 inline-flex items-center gap-1.5">
                <span>Browse All Active Services</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link href="/contact" className="btn-secondary text-xs px-5 py-2.5">
                Contact Sales Desk
              </Link>
            </div>
          </div>
        ) : (
          <div className={`grid ${gridCols} gap-7`}>
            {plans.map((plan) => {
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
                      : 'border-hairline shadow-card'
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

                  <div className="p-6 sm:p-8">
                    <h3 className="font-display font-bold text-2xl text-ink mb-2">
                      {plan.name}
                    </h3>
                    {plan.suitableFor && (
                      <p className="text-xs text-ink-muted leading-relaxed mb-6 min-h-[40px]">
                        {plan.suitableFor}
                      </p>
                    )}

                    <div className="pb-6 border-b border-hairline mb-6">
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
                        +18% GST (Tax credit invoice included)
                      </span>
                    </div>

                    <div className="space-y-2.5 mb-6 text-xs font-mono">
                      {plan.cores && (
                        <div className="flex items-center gap-2 text-ink">
                          <Cpu className="w-3.5 h-3.5 text-crimson shrink-0" />
                          <span>{plan.cores}</span>
                        </div>
                      )}
                      {plan.ram && (
                        <div className="flex items-center gap-2 text-ink">
                          <Layers className="w-3.5 h-3.5 text-crimson shrink-0" />
                          <span>{plan.ram}</span>
                        </div>
                      )}
                      {plan.storage && (
                        <div className="flex items-center gap-2 text-ink">
                          <HardDrive className="w-3.5 h-3.5 text-crimson shrink-0" />
                          <span>{plan.storage}</span>
                        </div>
                      )}
                      {plan.bandwidth && (
                        <div className="flex items-center gap-2 text-ink">
                          <Network className="w-3.5 h-3.5 text-crimson shrink-0" />
                          <span>{plan.bandwidth}</span>
                        </div>
                      )}
                    </div>

                    <div className="border-t border-hairline pt-4 mb-6">
                      <div className="text-[11px] font-mono font-semibold text-ink-muted uppercase tracking-wider mb-3">
                        {specHeading}
                      </div>
                      <ul className="space-y-2.5 text-xs font-body text-ink">
                        {extraFeature && (
                          <li className="flex items-start gap-2.5">
                            <Check className="w-3.5 h-3.5 text-success shrink-0 mt-0.5" />
                            <span>{extraFeature}</span>
                          </li>
                        )}
                        {(plan.features || []).map((feat, i) => (
                          <li key={i} className="flex items-start gap-2.5">
                            <Check className="w-3.5 h-3.5 text-success shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="p-6 sm:p-8 pt-0">
                    <button
                      type="button"
                      onClick={() =>
                        addToCart({
                          planId: plan.id,
                          planName: extraFeature ? `${plan.name} (${extraFeature})` : plan.name,
                          billingCycle: isOneTime ? 'monthly' : billingCycle,
                          unitPrice: price,
                          addOns: {},
                        })
                      }
                      className={`w-full h-11 rounded-md text-sm font-semibold transition-all flex items-center justify-center gap-2 ${
                        isPopular ? 'btn-primary' : 'btn-secondary border-hairline'
                      }`}
                    >
                      <span>{ctaLabel} {plan.name}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
