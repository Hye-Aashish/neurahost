'use client';

import React from 'react';
import { Cpu, HardDrive, Network, ShieldCheck, Server, ReceiptText } from 'lucide-react';

const TRUST_METRICS = [
  {
    icon: Cpu,
    title: 'AMD EPYC™ 9004 Processors',
    desc: 'Up to 3.7GHz Turbo, DDR5 ECC Registered Memory',
  },
  {
    icon: HardDrive,
    title: 'Enterprise Gen4 NVMe',
    desc: '1,000,000+ IOPS RAID-10 with Samsung PM9A3 SSDs',
  },
  {
    icon: Network,
    title: 'Direct NIXI Mumbai Peering',
    desc: 'Sub-5ms latency across Mumbai, Delhi, Bengaluru & HYD',
  },
  {
    icon: ShieldCheck,
    title: '100 Gbps Anti-DDoS Shield',
    desc: 'Inline Layer 3/4/7 packet filtering via Cloudflare Magic',
  },
  {
    icon: Server,
    title: 'Tier-4 Indian Datacenters',
    desc: 'Dual 2N power & HVAC, ISO 27001 & SOC-2 Type II',
  },
  {
    icon: ReceiptText,
    title: '18% GST Tax Invoices',
    desc: 'Full B2B Input Tax Credit (ITC) with your company GSTIN',
  },
];

export default function EnterpriseTrustBar() {
  return (
    <section className="bg-paper border-b-2 border-ink py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row items-center justify-between mb-8 pb-4 border-b border-ink/15 gap-4">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-success animate-pulse" />
            <span className="font-mono text-xs uppercase tracking-wider text-ink font-bold">
              ENTERPRISE HARDWARE SPECIFICATIONS & PEERING BEDROCK
            </span>
          </div>
          <div className="font-mono text-xs text-ink-muted">
            Zero Overselling • Physical Hardware Verification Available
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {TRUST_METRICS.map((metric, i) => {
            const Icon = metric.icon;
            return (
              <div
                key={i}
                className="flex items-start gap-4 p-4 rounded-2xl bg-cream/50 border border-ink/20 hover:border-ink hover:bg-cream transition-all group"
              >
                <div className="p-2.5 rounded-xl bg-paper border border-ink text-crimson group-hover:bg-crimson group-hover:text-paper transition-colors shrink-0 shadow-sm">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-display font-bold text-sm text-ink mb-1 group-hover:text-crimson transition-colors">
                    {metric.title}
                  </h4>
                  <p className="font-body text-xs text-ink-muted leading-relaxed">
                    {metric.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

