'use client';

import React from 'react';
import { Check, Info } from 'lucide-react';

const INCLUDED_FEATURES = [
  {
    title: 'Automated 256-Bit SSL Certificates',
    desc: 'Let’s Encrypt SSL provisioned and renewed automatically 30 days before expiry.',
  },
  {
    title: 'Daily Automated Offsite Backups',
    desc: 'Stored in geographically isolated standby storage with 1-click snapshot restore.',
  },
  {
    title: 'Zero-Downtime White-Glove Migration',
    desc: 'Senior systems engineers transfer your cPanel, files, and databases without disruption.',
  },
  {
    title: 'Hardware DDoS Scrubbing & Firewall',
    desc: 'Layer 3/4 and Layer 7 malicious packet filtering enabled on all ports as standard.',
  },
  {
    title: '24/7 Senior Human NOC Support',
    desc: 'Direct access to engineers with root and shell access via WhatsApp, phone, and tickets.',
  },
  {
    title: 'Standard Price Renewal Guarantee',
    desc: 'Your renewal rate matches the standard rate. Zero introductory discount trapdoors.',
  },
];

const PAID_ADDONS = [
  {
    title: 'Dedicated Static Clean IPv4',
    desc: 'Strictly IP-reputation verified for transactional outbound email delivery.',
    price: '₹250 / month',
  },
  {
    title: 'Additional NVMe Flash Storage',
    desc: 'Add 50 GB Gen4 NVMe block storage chunks on demand without server restart.',
    price: '₹400 / month',
  },
  {
    title: 'cPanel Solo / Pro License',
    desc: 'Official cPanel & WHM license provisioned and bound to your dedicated IP.',
    price: '₹1,250 / month',
  },
  {
    title: 'Premium Anycast DNS Shield',
    desc: 'Geographically load-balanced multi-region authoritative Anycast DNS nodes.',
    price: '₹150 / month',
  },
  {
    title: 'Custom BGP Route Announcement',
    desc: 'Bring your own IPv4/IPv6 ASN prefix for dedicated bare-metal routing.',
    price: '₹4,500 setup',
  },
];

export default function NoHiddenPricing() {
  return (
    <section id="pricing" className="py-24 bg-white border-b border-hairline">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-2xl mb-16">
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-2">
            Pricing Integrity
          </div>
          <h2 className="font-display font-bold text-3xl sm:text-4xl text-ink tracking-tight mb-3">
            Clear inclusions. No hidden extras.
          </h2>
          <p className="font-body text-base sm:text-lg text-ink-muted">
            The hosting industry is notorious for hidden renewal fees. At NeuraHost, what you see is what you pay tomorrow.
          </p>
        </div>

        {/* Two-Column Clean Tables Block */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* LEFT: INCLUDED FOR FREE */}
          <div className="bg-neutral-surface border border-hairline rounded-lg p-6 sm:p-8">
            <div className="flex items-center justify-between pb-4 border-b border-hairline mb-6">
              <div>
                <span className="font-mono text-xs font-bold text-success uppercase tracking-wider block">
                  Included As Standard
                </span>
                <h3 className="font-display font-bold text-xl text-ink mt-0.5">
                  Always Included For Free
                </h3>
              </div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-success-bg text-success text-xs font-mono font-medium">
                ₹0 Add-on Fee
              </span>
            </div>

            <div className="space-y-4">
              {INCLUDED_FEATURES.map((item, idx) => (
                <div key={idx} className="flex items-start gap-3 pb-4 border-b border-hairline/70 last:border-0 last:pb-0">
                  <div className="p-1 rounded-full bg-white border border-hairline text-success shrink-0 mt-0.5">
                    <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  </div>
                  <div>
                    <h4 className="text-sm font-semibold text-ink">
                      {item.title}
                    </h4>
                    <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* RIGHT: PAID ADD-ONS */}
          <div className="bg-neutral-surface border border-hairline rounded-lg p-6 sm:p-8">
            <div className="flex items-center justify-between pb-4 border-b border-hairline mb-6">
              <div>
                <span className="font-mono text-xs font-bold text-crimson uppercase tracking-wider block">
                  Optional Services
                </span>
                <h3 className="font-display font-bold text-xl text-ink mt-0.5">
                  Transparent Add-On Pricing
                </h3>
              </div>
              <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white border border-hairline text-ink-muted text-xs font-mono">
                No Auto-Opt-In
              </span>
            </div>

            <div className="space-y-4">
              {PAID_ADDONS.map((item, idx) => (
                <div key={idx} className="flex items-start justify-between gap-4 pb-4 border-b border-hairline/70 last:border-0 last:pb-0">
                  <div>
                    <h4 className="text-sm font-semibold text-ink">
                      {item.title}
                    </h4>
                    <p className="text-xs text-ink-muted leading-relaxed mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono text-xs font-bold text-ink whitespace-nowrap bg-white px-2.5 py-1 rounded border border-hairline inline-block">
                      {item.price}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
