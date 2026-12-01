'use client';

import React from 'react';
import Image from 'next/image';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import DynamicCategoryPlans from '@/components/DynamicCategoryPlans';
import { Activity } from 'lucide-react';

export default function ManagedHostingPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-site mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono font-medium text-crimson mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-crimson" />
              White-Glove Cloud Operations
            </div>
            <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-6xl text-ink tracking-tight mb-4 leading-tight">
              You write the code. We manage the infrastructure.
            </h1>
            <p className="font-body text-base sm:text-lg text-ink-muted max-w-xl leading-relaxed mb-8">
              Forget patching Linux kernels at 2:00 AM, configuring complex firewall tables, or troubleshooting database deadlocks. Senior Indian systems engineers manage your entire infrastructure stack 24/7.
            </p>
            <div className="flex flex-wrap gap-4 items-center">
              <a href="#plans" className="btn-primary">
                View Managed Plans
              </a>
              <span className="text-xs font-mono text-ink-muted">
                Direct phone &amp; WhatsApp hotline included
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-lg card-clean overflow-hidden rounded-2xl bg-[#F4F6F8] border border-hairline shadow-card group">
              <div className="relative aspect-[16/10] w-full overflow-hidden">
                <Image
                  src="/images/services/managed-hero.jpg"
                  alt="NeuraHost Managed Cloud Cluster Architecture"
                  fill
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  sizes="(max-width: 768px) 100vw, 540px"
                  priority
                />
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[10px] font-mono font-semibold text-ink border border-hairline shadow-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    24/7 NOC OPERATIONS
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-crimson text-[10px] font-mono text-white font-semibold shadow-xs">
                    &lt; 15m SLA
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <DynamicCategoryPlans
        categorySlug="managed"
        eyebrow="Managed Cloud Tiers"
        heading="Fully managed cloud hosting packages"
        subtitle="Comprehensive security hardening, automated backups, performance tuning, and direct engineer access."
        ctaLabel="Deploy"
        specHeading="Included Management Protocols:"
      />

      <Footer />
      <CartDrawer />
    </div>
  );
}
