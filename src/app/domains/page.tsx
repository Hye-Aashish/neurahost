'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import { Search, CheckCircle2, XCircle, RefreshCw, Globe, ArrowRight } from 'lucide-react';
import { useAppStore } from '@/lib/store';
import { PlanItem } from '@/lib/db';

export default function DomainsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [domainPlans, setDomainPlans] = useState<PlanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchResult, setSearchResult] = useState<null | {
    domain: string;
    status: 'available' | 'registered' | 'unknown';
    plan: PlanItem;
    price: number;
  }>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const addToCart = useAppStore((s) => s.addToCart);

  useEffect(() => {
    fetch('/api/plans')
      .then((r) => r.json())
      .then((data) => {
        if (data.success && Array.isArray(data.plans)) {
          setDomainPlans(
            (data.plans as PlanItem[]).filter(
              (p) => p.isActive && p.category.toLowerCase() === 'domains'
            )
          );
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const planFor = (domain: string): PlanItem | undefined => {
    const ext = `.${domain.split('.').slice(1).join('.')}`;
    return domainPlans.find((p) => p.name.toLowerCase().split(/[^a-z0-9.]+/).includes(ext));
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchTerm.trim() || domainPlans.length === 0) return;

    setIsSearching(true);
    setSearchError(null);
    setSearchResult(null);
    try {
      const typed = searchTerm.trim();
      const query = typed.includes('.') ? typed : `${typed}.in`;
      const res = await fetch(`/api/domains/check?domain=${encodeURIComponent(query)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const plan = planFor(data.domain);
      if (!plan) {
        setSearchError(`We do not sell this extension yet. Available packages are listed below.`);
        return;
      }
      setSearchResult({
        domain: data.domain,
        status: data.status,
        plan,
        price: plan.priceAnnualMonthly || plan.priceMonthly,
      });
    } catch (err) {
      setSearchError((err instanceof Error && err.message) || 'The domain could not be checked. Please try again.');
    } finally {
      setIsSearching(false);
    }
  };

  const handleClaimDomain = () => {
    if (!searchResult) return;
    addToCart({
      planId: searchResult.plan.id,
      planName: `${searchResult.plan.name}: ${searchResult.domain}`,
      billingCycle: 'annual',
      unitPrice: searchResult.price,
      domain: searchResult.domain,
      addOns: {},
    });
  };

  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-site mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono font-medium text-crimson mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-crimson" />
              Live registry availability check
            </div>
            <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-6xl text-ink tracking-tight mb-4 leading-tight">
              Search and register domains with zero markups
            </h1>
            <p className="font-body text-base sm:text-lg text-ink-muted max-w-xl leading-relaxed mb-8">
              Free WHOIS privacy protection, enterprise Anycast DNS, and instant registry locking — billed transparently in INR.
            </p>

            {/* DOMAIN SEARCH BAR */}
            <form
              onSubmit={handleSearch}
              className="flex items-center h-14 bg-white border border-hairline rounded-lg shadow-sm focus-within:border-crimson focus-within:ring-1 focus-within:ring-crimson p-1.5 max-w-xl mb-4"
            >
              <div className="flex items-center flex-1 px-3">
                <Search className="w-5 h-5 text-ink-muted mr-3 shrink-0" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Enter your domain name (e.g. startup.in)"
                  className="w-full bg-transparent font-body text-base text-ink focus:outline-none placeholder:text-ink-subtle"
                />
              </div>
              <button
                type="submit"
                disabled={isSearching || domainPlans.length === 0}
                className="btn-primary h-11 px-5 rounded-md text-sm shrink-0 disabled:opacity-50"
              >
                {isSearching ? <RefreshCw className="w-4 h-4 animate-spin" /> : 'Search'}
              </button>
            </form>

            {searchError && <p role="alert" className="text-xs text-crimson max-w-xl">{searchError}</p>}

            {searchResult && (
              <div className="p-4 rounded-lg bg-neutral-surface border border-hairline flex items-center justify-between max-w-xl animate-in fade-in duration-150">
                <div className="flex items-center gap-3">
                  {searchResult.status === 'available' ? (
                    <CheckCircle2 className="w-5 h-5 text-success shrink-0" />
                  ) : (
                    <XCircle className="w-5 h-5 text-ink-muted shrink-0" />
                  )}
                  <div>
                    <span className="text-sm font-semibold text-ink">
                      {searchResult.domain}{' '}
                      {searchResult.status === 'available'
                        ? 'is available'
                        : searchResult.status === 'registered'
                          ? 'is already registered'
                          : ': availability could not be confirmed'}
                    </span>
                    <span className="text-xs font-mono text-ink-muted block">
                      ₹{(searchResult.price * 12).toLocaleString('en-IN')}/yr (₹{searchResult.price}/mo) + 18% GST
                    </span>
                  </div>
                </div>
                {searchResult.status === 'available' && (
                  <button onClick={handleClaimDomain} className="btn-primary text-xs h-8 px-3">
                    Add to Cart
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-lg card-clean overflow-hidden rounded-2xl bg-[#F4F6F8] border border-hairline shadow-card group">
              <div className="relative aspect-[16/10] w-full overflow-hidden">
                <Image
                  src="/images/services/domains-hero.jpg"
                  alt="NeuraHost Global Anycast DNS & Domain Routing Network"
                  fill
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  sizes="(max-width: 768px) 100vw, 540px"
                  priority
                />
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[10px] font-mono font-semibold text-ink border border-hairline shadow-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    ANYCAST DNS &bull; 18 POPs
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-crimson text-[10px] font-mono text-white font-semibold shadow-xs">
                    &lt; 5ms Resolve
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* LIVE DOMAIN PLANS SCHEDULE */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface">
        <div className="max-w-site mx-auto">
          <div className="card-clean bg-white overflow-hidden shadow-card">
            <div className="p-6 border-b border-hairline">
              <h2 className="font-display font-bold text-xl text-ink">
                Domain Registration Plans
              </h2>
              <p className="text-xs text-ink-muted mt-1">
                Popular domain extensions with instant DNS management, registrar lock, and WHOIS privacy.
              </p>
            </div>

            {loading ? (
              <div className="p-8 text-xs font-mono text-ink-muted">Loading domain catalog...</div>
            ) : domainPlans.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <Globe className="w-8 h-8 text-crimson mx-auto" />
                <div className="font-display font-bold text-base text-ink">
                  No domain registration packages currently published
                </div>
                <p className="text-xs text-ink-muted">
                  Domains can be added by an Administrator in the Services &amp; Pricing catalog.
                </p>
                <Link href="/pricing" className="btn-primary text-xs px-4 py-2 inline-flex items-center gap-1.5">
                  <span>Browse Active Hosting Plans</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-body text-xs border-collapse">
                  <thead>
                    <tr className="bg-neutral-surface border-b border-hairline font-mono font-semibold uppercase text-[11px] text-ink-muted tracking-wider">
                      <th className="py-3.5 px-6">Domain Package</th>
                      <th className="py-3.5 px-6">Extension / DNS</th>
                      <th className="py-3.5 px-6">Monthly Rate</th>
                      <th className="py-3.5 px-6">Annual Rate (12 mo)</th>
                      <th className="py-3.5 px-6 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {domainPlans.map((plan) => {
                      const annualUnit = plan.priceAnnualMonthly || plan.priceMonthly;
                      return (
                        <tr key={plan.id} className="hover:bg-neutral-surface/60 transition-colors">
                          <td className="py-4 px-6">
                            <div className="font-display font-bold text-base text-ink">{plan.name}</div>
                            {plan.suitableFor && (
                              <div className="text-[11px] text-ink-muted mt-0.5">{plan.suitableFor}</div>
                            )}
                          </td>
                          <td className="py-4 px-6 text-ink-muted font-mono">
                            {plan.cores} &bull; {plan.storage}
                          </td>
                          <td className="py-4 px-6 font-mono font-semibold text-ink">
                            ₹{plan.priceMonthly.toLocaleString('en-IN')}/mo
                          </td>
                          <td className="py-4 px-6 font-mono font-bold text-crimson">
                            ₹{(annualUnit * 12).toLocaleString('en-IN')}/yr (₹{annualUnit}/mo)
                          </td>
                          <td className="py-4 px-6 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                addToCart({
                                  planId: plan.id,
                                  planName: plan.name,
                                  billingCycle: 'annual',
                                  unitPrice: annualUnit,
                                  addOns: {},
                                })
                              }
                              className="btn-outline-hairline text-xs h-8 px-3"
                            >
                              Register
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

      <Footer />
      <CartDrawer />
    </div>
  );
}
