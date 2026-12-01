'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Check, ArrowRight } from 'lucide-react';
import { PlanItem } from '@/lib/db';
import { useAppStore } from '@/lib/store';

export default function Hero() {
  const [featuredPlan, setFeaturedPlan] = useState<PlanItem | null>(null);
  const [loading, setLoading] = useState(true);
  const addToCart = useAppStore((s) => s.addToCart);

  useEffect(() => {
    fetch('/api/plans')
      .then((r) => r.json())
      .then((data) => {
        if (data.success && Array.isArray(data.plans)) {
          const activePlans = (data.plans as PlanItem[]).filter((p) => p.isActive);
          const pick =
            activePlans.find((p) => p.badge?.toLowerCase().includes('popular')) ||
            activePlans.find((p) => p.id === 'business-pro') ||
            activePlans[0] ||
            null;
          setFeaturedPlan(pick);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const featuredPrice = featuredPlan
    ? featuredPlan.billingInterval === 'one-time'
      ? featuredPlan.priceMonthly
      : featuredPlan.priceAnnualMonthly || Math.round(featuredPlan.priceMonthly * 0.8)
    : null;

  return (
    <section className="bg-white border-b border-hairline py-24 lg:py-28">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-center">
          {/* LEFT: TEXT CONTENT */}
          <div className="lg:col-span-7 flex flex-col items-start">
            <div className="text-sm font-medium text-crimson mb-4">
              Servers in India &middot; 24/7 support
            </div>

            <h1
              className="font-display font-bold text-ink leading-[1.1] tracking-[-0.03em] mb-6"
              style={{ fontSize: 'clamp(36px, 5vw, 62px)' }}
            >
              Hosting that stays up.<br />
              Support that picks up.
            </h1>

            <p className="font-body text-lg sm:text-[19px] text-ink-muted leading-[1.6] max-w-[560px] mb-8">
              Shared, VPS and dedicated hosting for Indian businesses. Set up in minutes, billed in rupees with a proper GST invoice, and backed by a team you can actually reach.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full sm:w-auto">
              <Link
                href="#products"
                className="inline-flex items-center justify-center px-7 py-3.5 rounded-lg bg-crimson hover:bg-crimson-dark text-white font-semibold text-sm transition-colors text-center w-full sm:w-auto shadow-none"
              >
                View plans
              </Link>
              <Link
                href="/contact"
                className="inline-flex items-center justify-center px-7 py-3.5 rounded-lg border border-hairline hover:border-ink text-ink bg-white font-medium text-sm transition-colors text-center w-full sm:w-auto"
              >
                Talk to our team
              </Link>
            </div>
          </div>

          {/* RIGHT: DYNAMIC FEATURED PLAN CARD FROM ADMIN CATALOG */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            {loading ? (
              <div className="w-full max-w-md h-80 bg-neutral-surface border border-hairline rounded-lg animate-pulse" />
            ) : featuredPlan && featuredPrice !== null ? (
              <div className="w-full max-w-md bg-neutral-surface border border-hairline rounded-lg p-6 sm:p-8 shadow-xs">
                <div className="flex items-start justify-between pb-4 border-b border-hairline mb-5 gap-3">
                  <div>
                    <span className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider block mb-1">
                      {featuredPlan.badge || 'Featured Plan'}
                    </span>
                    <h2 className="font-display font-bold text-2xl text-ink">
                      {featuredPlan.name}
                    </h2>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono font-bold text-3xl text-ink leading-tight">
                      ₹{featuredPrice.toLocaleString('en-IN')}
                      <span className="text-xs font-normal text-ink-muted">
                        {featuredPlan.billingInterval === 'one-time' ? '' : '/mo'}
                      </span>
                    </div>
                    <span className="text-[11px] font-body text-ink-muted block mt-0.5">
                      + 18% GST (ITC eligible)
                    </span>
                  </div>
                </div>

                <div className="space-y-3 mb-6 font-body text-sm text-ink">
                  {(featuredPlan.features && featuredPlan.features.length > 0
                    ? featuredPlan.features.slice(0, 5)
                    : [
                        `${featuredPlan.cores} • ${featuredPlan.ram}`,
                        `${featuredPlan.storage} • ${featuredPlan.bandwidth}`,
                        '18% GST Itemized Tax Invoice Included',
                        '24/7 Indian Technical Support',
                      ]
                  ).map((feat, idx) => (
                    <div key={idx} className="flex items-start gap-2.5">
                      <Check className="w-4 h-4 text-success shrink-0 mt-0.5 stroke-[2]" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    addToCart({
                      planId: featuredPlan.id,
                      planName: featuredPlan.name,
                      billingCycle: featuredPlan.billingInterval === 'one-time' ? 'monthly' : 'annual',
                      unitPrice: featuredPrice,
                      addOns: {},
                    })
                  }
                  className="w-full h-11 rounded-lg bg-white border border-hairline hover:border-ink text-ink font-semibold text-xs transition-colors flex items-center justify-center gap-1.5"
                >
                  <span>Select {featuredPlan.name}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="w-full max-w-md bg-neutral-surface border border-hairline rounded-lg p-6 sm:p-8 shadow-xs text-center">
                <h2 className="font-display font-bold text-xl text-ink mb-2">
                  Custom Cloud &amp; Server Solutions
                </h2>
                <p className="text-sm text-ink-muted mb-5">
                  Configure your hosting infrastructure in Mumbai &amp; Bengaluru data centers.
                </p>
                <Link href="/pricing" className="btn-primary text-xs px-5 py-2.5 inline-flex items-center gap-1.5">
                  <span>Explore Catalog</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
