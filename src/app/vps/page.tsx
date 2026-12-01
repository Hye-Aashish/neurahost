'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import DynamicCategoryPlans from '@/components/DynamicCategoryPlans';
import { Terminal } from 'lucide-react';

const OS_OPTIONS = ['Ubuntu 24.04 LTS', 'Debian 12', 'AlmaLinux 9', 'Rocky Linux 9', 'Arch Linux'];

export default function VPSHostingPage() {
  const [selectedOS, setSelectedOS] = useState('Ubuntu 24.04 LTS');

  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-site mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono font-medium text-crimson mb-4">
              <span className="w-1.5 h-1.5 rounded-full bg-crimson" />
              Dedicated Compute Infrastructure
            </div>
            <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-6xl text-ink tracking-tight mb-4 leading-tight">
              High-frequency NVMe Cloud VPS with dedicated vCPUs
            </h1>
            <p className="font-body text-base sm:text-lg text-ink-muted max-w-xl leading-relaxed mb-8">
              Zero noisy neighbors. Dedicated KVM compute, Gen4 NVMe RAID-10 arrays, and 10Gbps direct NIXI peering in Mumbai BOM-1. Full root SSH access in 45 seconds.
            </p>

            {/* OS Selector Pills */}
            <div className="mb-8">
              <span className="text-xs font-mono text-ink-muted block uppercase tracking-wider mb-2">
                Select Base Operating System
              </span>
              <div className="flex flex-wrap gap-2">
                {OS_OPTIONS.map((os) => (
                  <button
                    key={os}
                    type="button"
                    onClick={() => setSelectedOS(os)}
                    className={`px-3 py-1.5 rounded-md text-xs font-mono transition-all border ${
                      selectedOS === os
                        ? 'bg-ink text-white border-ink font-semibold'
                        : 'bg-neutral-surface text-ink border-hairline hover:border-ink'
                    }`}
                  >
                    {os}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-4 items-center">
              <a href="#plans" className="btn-primary">
                View Live VPS Plans
              </a>
              <span className="text-xs font-mono text-ink-muted">
                1 Clean Static IPv4 included
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-lg card-clean overflow-hidden rounded-2xl bg-[#F4F6F8] border border-hairline shadow-card group">
              <div className="relative aspect-[16/10] w-full overflow-hidden">
                <Image
                  src="/images/services/vps-hero.jpg"
                  alt="NeuraHost KVM Cloud VPS Hypervisor Slices"
                  fill
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  sizes="(max-width: 768px) 100vw, 540px"
                  priority
                />
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[10px] font-mono font-semibold text-ink border border-hairline shadow-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    BOM-1 KVM HYPERVISOR
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-crimson text-[10px] font-mono text-white font-semibold shadow-xs">
                    385k NVMe IOPS
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <DynamicCategoryPlans
        categorySlug="vps"
        eyebrow="VPS Configurations"
        heading="Scalable dedicated vCPU compute instances"
        subtitle="All instances include full root SSH access, clean IPv4 allocation, and 24/7 human NOC support."
        ctaLabel="Deploy"
        extraFeature={`Selected OS: ${selectedOS}`}
        specHeading="KVM Instance Specifications:"
      />

      <Footer />
      <CartDrawer />
    </div>
  );
}
