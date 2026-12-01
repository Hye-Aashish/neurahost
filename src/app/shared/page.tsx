'use client';

import React from 'react';
import Image from 'next/image';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import DynamicCategoryPlans from '@/components/DynamicCategoryPlans';
import { Layers } from 'lucide-react';

const FAQS = [
  {
    q: 'Will my website slow down if another user gets traffic?',
    a: 'No. Unlike traditional shared hosts that pack thousands of users onto one noisy server, NeuraHost enforces strict CloudLinux kernel-level cgroups container isolation (CageFS). Your allocated RAM and CPU cycles are exclusively yours.',
  },
  {
    q: 'Is there any hidden renewal fee after the first year?',
    a: 'Zero. Your renewal price is governed directly by your active service subscription rate with itemized GST.',
  },
  {
    q: 'Can I claim 18% GST tax input credit?',
    a: 'Yes. Simply enter your company GSTIN during checkout. You receive an automated Indian Tax Invoice compliant with GST rules immediately upon payment.',
  },
  {
    q: 'How does your free 24-hour website migration work?',
    a: 'After signup, submit a migration request from our Migration desk or Support Tickets. Our engineers transfer your files, databases, and emails onto your NeuraHost server with zero downtime.',
  },
];

export default function SharedHostingPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-site mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono font-medium text-crimson mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-crimson" />
              Shared NVMe Infrastructure
            </div>
            <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-6xl text-ink tracking-tight mb-4 leading-tight">
              High-speed NVMe shared hosting on Indian soil
            </h1>
            <p className="font-body text-base sm:text-lg text-ink-muted max-w-xl leading-relaxed mb-8">
              True kernel-isolated containers on high-speed NVMe arrays in Mumbai &amp; Bengaluru. The cost-efficiency of shared hosting without noisy-neighbor compromises.
            </p>
            <div className="flex flex-wrap gap-4 items-center">
              <a href="#plans" className="btn-primary">
                Explore Live Shared Plans
              </a>
              <span className="text-xs font-mono text-ink-muted">
                Free 24h inbound migration included
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-lg card-clean overflow-hidden rounded-2xl bg-[#F4F6F8] border border-hairline shadow-card group">
              <div className="relative aspect-[16/10] w-full overflow-hidden">
                <Image
                  src="/images/services/shared-hero.jpg"
                  alt="NeuraHost Shared NVMe Cloud Storage Architecture"
                  fill
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  sizes="(max-width: 768px) 100vw, 540px"
                  priority
                />
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[10px] font-mono font-semibold text-ink border border-hairline shadow-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    BOM-1 &amp; BLR-1 CLUSTERS
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-crimson text-[10px] font-mono text-white font-semibold shadow-xs">
                    100% Gen4 NVMe
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <DynamicCategoryPlans
        categorySlug="shared"
        eyebrow="Shared Hosting Tiers"
        heading="Simple, transparent shared hosting plans"
        subtitle="All plans include free Let's Encrypt SSL, isolated container resources, and 24/7 human NOC support."
        ctaLabel="Deploy"
        specHeading="Included Features:"
      />

      {/* FAQS SECTION */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-3xl mx-auto">
          <div className="mb-12">
            <h2 className="font-display font-bold text-3xl text-ink tracking-tight mb-2">
              Frequently asked questions about shared hosting
            </h2>
            <p className="font-body text-sm text-ink-muted">
              Clear answers about isolation, performance, and resource limits.
            </p>
          </div>

          <div className="space-y-4">
            {FAQS.map((faq, i) => (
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
