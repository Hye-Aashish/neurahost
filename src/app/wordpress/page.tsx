'use client';

import React from 'react';
import Image from 'next/image';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import DynamicCategoryPlans from '@/components/DynamicCategoryPlans';
import { Gauge } from 'lucide-react';

const WP_FAQS = [
  {
    q: 'How does LiteSpeed compare to standard Apache or Nginx?',
    a: 'LiteSpeed Web Server reads standard .htaccess files natively but handles concurrent requests via event-driven architecture. Combined with the LSCache plugin, page render times drop by up to 75% compared to Apache.',
  },
  {
    q: 'Is Redis Object Caching enabled automatically?',
    a: 'Yes. On our Business and Enterprise WordPress tiers, Redis is provisioned as an in-memory unix socket instance so WooCommerce product catalogs and WordPress queries resolve from RAM in under 1ms.',
  },
  {
    q: 'Will my plugins and themes transfer safely during migration?',
    a: 'Yes. Our engineers transfer complete WordPress file systems, MySQL databases, and wp-config credentials onto NeuraHost with zero downtime.',
  },
];

export default function WordPressHostingPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-site mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono font-medium text-crimson mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-crimson" />
              Managed WordPress Engine
            </div>
            <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-6xl text-ink tracking-tight mb-4 leading-tight">
              Managed WordPress hosting for sub-100ms response times
            </h1>
            <p className="font-body text-base sm:text-lg text-ink-muted max-w-xl leading-relaxed mb-8">
              LiteSpeed Web Server, pre-configured Redis in-memory object caching, and automated staging environments hosted on Tier-4 Mumbai and Bengaluru infrastructure.
            </p>
            <div className="flex flex-wrap gap-4 items-center">
              <a href="#plans" className="btn-primary">
                View WordPress Plans
              </a>
              <span className="text-xs font-mono text-ink-muted">
                Free zero-downtime migration
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-lg card-clean overflow-hidden rounded-2xl bg-[#F4F6F8] border border-hairline shadow-card group">
              <div className="relative aspect-[16/10] w-full overflow-hidden">
                <Image
                  src="/images/services/wordpress-hero.jpg"
                  alt="NeuraHost Managed WordPress Cache Stack Architecture"
                  fill
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  sizes="(max-width: 768px) 100vw, 540px"
                  priority
                />
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[10px] font-mono font-semibold text-ink border border-hairline shadow-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    LITESPEED + REDIS
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-crimson text-[10px] font-mono text-white font-semibold shadow-xs">
                    38ms TTFB
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <DynamicCategoryPlans
        categorySlug="wordpress"
        eyebrow="WordPress Hosting Plans"
        heading="Optimized for blogs, agencies, and WooCommerce"
        subtitle="All plans include free Let's Encrypt SSL, LiteSpeed + Redis performance stack, and 24/7 human NOC support."
        ctaLabel="Deploy"
        specHeading="Performance Inclusions:"
      />

      {/* FAQS SECTION */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-3xl mx-auto">
          <div className="mb-12">
            <h2 className="font-display font-bold text-3xl text-ink tracking-tight mb-2">
              Frequently asked questions about WordPress hosting
            </h2>
            <p className="font-body text-sm text-ink-muted">
              Everything you need to know about LiteSpeed caching, Redis, and WooCommerce performance.
            </p>
          </div>

          <div className="space-y-4">
            {WP_FAQS.map((faq, i) => (
              <div key={i} className="p-6 rounded-lg bg-neutral-surface border border-hairline">
                <h3 className="font-display font-bold text-base text-ink mb-2">
                  {faq.q}
                </h3>
                <p className="font-body text-sm text-ink-muted leading-relaxed">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
      <CartDrawer />
    </div>
  );
}
