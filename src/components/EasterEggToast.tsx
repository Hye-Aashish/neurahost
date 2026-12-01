'use client';

import React from 'react';
import { X, Sparkles, Coffee } from 'lucide-react';
import { useAppStore } from '@/lib/store';

export default function EasterEggToast() {
  const easterEggActive = useAppStore((s) => s.easterEggActive);
  const dismissEasterEgg = useAppStore((s) => s.dismissEasterEgg);

  if (!easterEggActive) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 max-w-sm animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="card-pukka p-5 bg-paper border-2 border-ink shadow-solid flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-butter flex items-center justify-center shrink-0 border border-ink">
          <Coffee className="w-5 h-5 text-crimson" />
        </div>

        <div className="flex-1">
          <div className="flex items-center justify-between mb-1">
            <span className="font-mono text-xs font-bold text-crimson uppercase">
              ★ SECRET EASTER EGG!
            </span>
            <button
              onClick={dismissEasterEgg}
              className="text-ink-muted hover:text-ink"
              aria-label="Dismiss toast"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <p className="font-display font-bold text-sm text-ink mb-1">
            Chai break over!
          </p>
          <p className="font-body text-xs text-ink-muted leading-relaxed mb-3">
            Mumbai node BOM-1 is currently running cool at 18.2°C with 0 dropped packets in 842 consecutive days.
          </p>

          <div className="px-2.5 py-1.5 rounded-lg bg-cream border border-ink text-[11px] font-mono text-ink">
            Use secret coupon <strong className="text-crimson font-black">CHAI</strong> in cart for 10% off!
          </div>
        </div>
      </div>
    </div>
  );
}

