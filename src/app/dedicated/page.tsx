'use client';

import React from 'react';
import Image from 'next/image';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import DynamicCategoryPlans from '@/components/DynamicCategoryPlans';
import { Server } from 'lucide-react';

export default function DedicatedHostingPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-site mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono font-medium text-crimson mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-crimson" />
              100% Dedicated Bare-Metal Iron
            </div>
            <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-6xl text-ink tracking-tight mb-4 leading-tight">
              Bare-metal dedicated servers on Indian soil
            </h1>
            <p className="font-body text-base sm:text-lg text-ink-muted max-w-xl leading-relaxed mb-8">
              100% physical isolated hardware in Mumbai Tier-4 BOM-1. Dedicated AMD EPYC™ processors, out-of-band IPMI remote console, and sub-2 hour physical hardware replacement SLA.
            </p>
            <div className="flex flex-wrap gap-4 items-center">
              <a href="#plans" className="btn-primary">
                View Bare-Metal Servers
              </a>
              <span className="text-xs font-mono text-ink-muted">
                Dual 10GbE uplink + IPMI included
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-lg card-clean overflow-hidden rounded-2xl bg-[#F4F6F8] border border-hairline shadow-card group">
              <div className="relative aspect-[16/10] w-full overflow-hidden">
                <Image
                  src="/images/services/dedicated-hero.jpg"
                  alt="NeuraHost Bare-Metal Dual-Socket Server Blade"
                  fill
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  sizes="(max-width: 768px) 100vw, 540px"
                  priority
                />
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[10px] font-mono font-semibold text-ink border border-hairline shadow-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    BOM-1 DEDICATED RACK
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-crimson text-[10px] font-mono text-white font-semibold shadow-xs">
                    100% Bare Metal
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <DynamicCategoryPlans
        categorySlug="dedicated"
        eyebrow="Bare-Metal Configurations"
        heading="Enterprise bare-metal dedicated servers"
        subtitle="All servers include full remote IPMI console, clean IPv4 subnets, 10Gbps network interfaces, and 18% GST tax invoices."
        ctaLabel="Deploy"
        specHeading="Hardware Specifications:"
      />

      <Footer />
      <CartDrawer />
    </div>
  );
}
