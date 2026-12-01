'use client';

import React from 'react';

const MARQUEE_ITEMS = [
  'NEURAHOST',
  '100% NVME DISKS',
  'MUMBAI & BENGALURU DATA CENTRES',
  'GST TAX INVOICES READY',
  'UPI & RUPAY READY',
  'FREE 24H MIGRATION',
  'TALK TO ACTUAL SYSADMINS',
  'ZERO LOCK-IN',
  'DAILY OFFSITE BACKUPS',
  '99.9% UPTIME',
];

export default function MarqueeStrip() {
  return (
    <div className="relative z-20 py-5 overflow-hidden bg-butter border-y-2 border-ink -rotate-2 scale-[1.02] shadow-sm select-none my-8">
      <div className="flex w-max animate-marquee">
        {/* Track duplicated twice for infinite seamless loop */}
        {[0, 1].map((copyIndex) => (
          <div key={copyIndex} className="flex items-center gap-8 shrink-0 pr-8">
            {MARQUEE_ITEMS.map((item, i) => (
              <div key={i} className="flex items-center gap-8">
                <span className="font-display font-black text-2xl sm:text-3xl md:text-4xl text-crimson tracking-tight uppercase whitespace-nowrap">
                  {item}
                </span>
                <span className="text-ink font-black text-xl sm:text-2xl">★</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

