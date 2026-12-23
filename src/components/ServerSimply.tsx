'use client';

import { Server, Receipt, Zap, ShieldCheck } from 'lucide-react';

const STEPS = [
  {
    num: '01',
    icon: Server,
    title: 'Select your architecture',
    desc: 'Choose shared NVMe, managed WordPress, or dedicated bare-metal. Transparent resource allocations with zero overselling.',
  },
  {
    num: '02',
    icon: Receipt,
    title: 'Transparent INR billing',
    desc: 'Instant UPI, corporate NetBanking, or card payment. Itemized 18% GST tax invoices generated immediately with your company GSTIN.',
  },
  {
    num: '03',
    icon: Zap,
    title: 'Setup by our engineers',
    desc: 'Your compute instance, NVMe storage array, clean IP address, and SSL certificates are prepared by our team after payment. Login details appear in your dashboard.',
  },
  {
    num: '04',
    icon: ShieldCheck,
    title: 'Continuous NOC observability',
    desc: 'Senior systems engineers monitor packet jitter, thermal health, and BGP routes 24/7. When you call, an engineer answers.',
  },
];

export default function ServerSimply() {
  return (
    <section className="py-24 bg-white border-b border-hairline">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header: Left-aligned with short supporting line */}
        <div className="max-w-2xl mb-16">
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-2">
            Deployment Pipeline
          </div>
          <h2 className="font-display font-bold text-3xl sm:text-4xl text-ink tracking-tight mb-3">
            How NeuraHost infrastructure works
          </h2>
          <p className="font-body text-base sm:text-lg text-ink-muted">
            Simple, predictable server operations from initial provisioning to round-the-clock enterprise support.
          </p>
        </div>

        {/* 4 Numbered Steps on a Horizontal Timeline with Hairline Connectors */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 relative">
          {STEPS.map((step, idx) => {
            const Icon = step.icon;
            return (
              <div key={step.num} className="relative flex flex-col items-start group">
                {/* Step Number & Connector Line */}
                <div className="flex items-center gap-3 w-full mb-6">
                  <span className="font-mono text-xs font-bold text-crimson px-2.5 py-1 rounded bg-crimson-tint border border-crimson/20">
                    Step {step.num}
                  </span>
                  {idx < STEPS.length - 1 && (
                    <div className="hidden lg:block flex-1 h-px bg-hairline" />
                  )}
                </div>

                {/* Step Icon */}
                <div className="w-12 h-12 rounded-lg bg-neutral-surface border border-hairline flex items-center justify-center text-ink mb-5 group-hover:border-crimson group-hover:text-crimson transition-colors">
                  <Icon className="w-6 h-6 stroke-[1.5]" />
                </div>

                {/* Step Content */}
                <h3 className="text-lg font-semibold text-ink mb-2">
                  {step.title}
                </h3>
                <p className="text-sm text-ink-muted leading-relaxed">
                  {step.desc}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
