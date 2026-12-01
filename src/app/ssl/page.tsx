'use client';

import React from 'react';
import Image from 'next/image';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import DynamicCategoryPlans from '@/components/DynamicCategoryPlans';
import { ArrowRight, Lock } from 'lucide-react';

export default function SSLPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white relative overflow-hidden">
        <div className="max-w-site mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono text-ink-muted mb-6">
              <span className="w-2 h-2 rounded-full bg-crimson" />
              <span>Cryptographic Security &amp; Data Integrity</span>
            </div>

            <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-6xl text-ink leading-[1.08] tracking-[-0.03em] mb-6">
              Enterprise SSL certificates &amp; browser trust
            </h1>

            <p className="font-body text-base sm:text-lg text-ink-muted max-w-xl leading-relaxed mb-8">
              We believe basic SSL encryption is a fundamental requirement of the modern web, not a costly upsell. Free Let&apos;s Encrypt comes pre-activated on every single NeuraHost hosting account.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <a href="#plans" className="btn-primary">
                <span>View SSL Certificates</span>
                <ArrowRight className="w-4 h-4" />
              </a>
              <span className="text-xs font-mono text-ink-muted">
                Pre-installed &bull; Auto-renewed &bull; HTTP/3 Ready
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-lg card-clean overflow-hidden rounded-2xl bg-[#F4F6F8] border border-hairline shadow-card group">
              <div className="relative aspect-[16/10] w-full overflow-hidden">
                <Image
                  src="/images/services/ssl-hero.jpg"
                  alt="NeuraHost Enterprise TLS Encryption & SSL Shield"
                  fill
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  sizes="(max-width: 768px) 100vw, 540px"
                  priority
                />
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[10px] font-mono font-semibold text-ink border border-hairline shadow-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    TLS 1.3 &bull; SHA-256
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-crimson text-[10px] font-mono text-white font-semibold shadow-xs">
                    A+ SSL Labs
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <DynamicCategoryPlans
        categorySlug="security"
        eyebrow="Security & SSL Certificates"
        heading="SSL protection tailored for your organization"
        subtitle="Commercial wildcard, EV, and enterprise TLS certificates managed live from the catalog."
        ctaLabel="Purchase"
        specHeading="Included Protections:"
      />

      <Footer />
      <CartDrawer />
    </div>
  );
}
