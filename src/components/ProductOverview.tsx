'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Layers,
  Cpu,
  Server,
  HardDrive,
  Globe,
  Lock,
  ArrowRight,
  Zap,
  Mail,
  Key,
  Archive,
  Tag,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { PlanItem, ServiceCategory } from '@/lib/db';

const CATEGORY_ROUTE_MAP: Record<string, string> = {
  shared: '/shared',
  wordpress: '/wordpress',
  vps: '/vps',
  dedicated: '/dedicated',
  managed: '/managed',
  security: '/ssl',
  domains: '/domains',
};

function getCategoryIcon(iconName?: string, slug?: string) {
  switch (iconName || slug) {
    case 'Server':
    case 'shared':
      return Layers;
    case 'Sparkles':
    case 'wordpress':
    case 'Cpu':
    case 'vps':
      return Cpu;
    case 'HardDrive':
    case 'dedicated':
      return HardDrive;
    case 'ShieldCheck':
    case 'security':
      return Lock;
    case 'Globe':
    case 'domains':
      return Globe;
    case 'Mail':
    case 'email':
      return Mail;
    case 'Key':
    case 'licenses':
      return Key;
    case 'Archive':
    case 'backups':
      return Archive;
    case 'Layers':
    case 'cloud':
      return Server;
    default:
      return Tag;
  }
}

export default function ProductOverview() {
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetch('/api/categories'), fetch('/api/plans')])
      .then(async ([cRes, pRes]) => {
        const [cData, pData] = await Promise.all([cRes.json(), pRes.json()]);
        if (cData.success && Array.isArray(cData.categories)) {
          setCategories(cData.categories);
        }
        if (pData.success && Array.isArray(pData.plans)) {
          setPlans((pData.plans as PlanItem[]).filter((p) => p.isActive));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const cards = categories
    .map((cat) => {
      const catPlans = plans.filter(
        (p) => p.category.toLowerCase() === cat.slug.toLowerCase()
      );
      if (catPlans.length === 0) return null;
      const minPrice = Math.min(
        ...catPlans.map((p) =>
          p.billingInterval === 'one-time'
            ? p.priceMonthly
            : p.priceAnnualMonthly || p.priceMonthly
        )
      );
      const href = CATEGORY_ROUTE_MAP[cat.slug.toLowerCase()] || `/pricing?category=${cat.slug}`;
      return {
        id: cat.id || cat.slug,
        icon: getCategoryIcon(cat.icon, cat.slug),
        title: cat.name,
        desc: cat.description || `Explore ${cat.name} plans, hardware specifications, and transparent INR billing.`,
        startingPrice: `₹${minPrice.toLocaleString('en-IN')}`,
        period: catPlans.every((p) => p.billingInterval === 'one-time') ? ' one-time' : '/mo',
        link: href,
        count: catPlans.length,
      };
    })
    .filter(Boolean) as {
    id: string;
    icon: React.ElementType;
    title: string;
    desc: string;
    startingPrice: string;
    period: string;
    link: string;
    count: number;
  }[];

  return (
    <section className="py-24 bg-neutral-surface border-b border-hairline">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-14">
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-2">
            Infrastructure Spectrum
          </div>
          <h2 className="font-display font-bold text-3xl sm:text-4xl text-ink tracking-tight mb-3">
            Hosting products &amp; services engineered for reliability
          </h2>
          <p className="font-body text-base sm:text-lg text-ink-muted">
            Shared NVMe hosting, cloud VPS, bare-metal servers, SSL certificates, and managed operations built for Indian workloads.
          </p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map((idx) => (
              <div key={idx} className="card-clean h-56 bg-white border border-hairline animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {cards.map((prod) => {
              const Icon = prod.icon;
              return (
                <Link
                  key={prod.id}
                  href={prod.link}
                  className="card-clean p-6 flex flex-col justify-between group hover:border-crimson/50"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <div className="w-10 h-10 rounded-md bg-neutral-surface border border-hairline flex items-center justify-center text-crimson group-hover:bg-crimson-tint transition-colors">
                        <Icon className="w-5 h-5 stroke-[1.5]" />
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-neutral-surface border border-hairline font-mono text-[10px] text-ink-muted">
                        {prod.count} active
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-ink group-hover:text-crimson transition-colors mb-2">
                      {prod.title}
                    </h3>
                    <p className="text-sm text-ink-muted leading-relaxed mb-6">
                      {prod.desc}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-hairline flex items-center justify-between">
                    <div>
                      <span className="text-[11px] font-mono text-ink-muted block uppercase">
                        Starting at
                      </span>
                      <span className="font-mono text-base font-bold text-ink">
                        {prod.startingPrice}
                        <span className="text-xs text-ink-muted font-normal">
                          {prod.period}
                        </span>
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-crimson group-hover:translate-x-1 transition-transform">
                      <span>Configure</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              );
            })}

            {/* Always preserve Free 24h Inbound Migration */}
            <Link
              href="/migration"
              className="card-clean p-6 flex flex-col justify-between group hover:border-crimson/50"
            >
              <div>
                <div className="flex items-center justify-between mb-5">
                  <div className="w-10 h-10 rounded-md bg-neutral-surface border border-hairline flex items-center justify-center text-crimson group-hover:bg-crimson-tint transition-colors">
                    <Zap className="w-5 h-5 stroke-[1.5]" />
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 font-mono text-[10px] text-emerald-700 font-semibold">
                    NeuraHost Exclusive
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-ink group-hover:text-crimson transition-colors mb-2">
                  Free 24h Inbound Migration
                </h3>
                <p className="text-sm text-ink-muted leading-relaxed mb-6">
                  Moving to NeuraHost from any external host is 100% free. Our engineers transfer files, DBs &amp; emails exclusively onto your NeuraHost server.
                </p>
              </div>

              <div className="pt-4 border-t border-hairline flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-mono text-ink-muted block uppercase">
                    Migration Fee
                  </span>
                  <span className="font-mono text-base font-bold text-ink">
                    Free
                    <span className="text-xs text-ink-muted font-normal"> with plan</span>
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-crimson group-hover:translate-x-1 transition-transform">
                  <span>Request</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
