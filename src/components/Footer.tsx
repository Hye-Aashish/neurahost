'use client';

import Link from 'next/link';
import { ArrowUp } from 'lucide-react';
import NeuraHostLogo from './NeuraHostLogo';
import { useBranding } from './BrandingProvider';

export default function Footer() {
  const brand = useBranding();
  const name = (brand.platformName || 'NeuraHost').toUpperCase();
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="relative bg-crimson text-paper pt-16 pb-12 overflow-hidden border-t-2 border-ink">
      {/* TONE-ON-TONE TYPOGRAPHIC MOTIF IN FOOTER */}
      <div
        className="absolute inset-0 pointer-events-none select-none overflow-hidden opacity-5"
        aria-hidden="true"
      >
        <div className="text-[180px] font-display font-black leading-none text-paper whitespace-nowrap">
          {`${name} ${name} ${name} ${name}`}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        {/* TOP SIGN-OFF ROW */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pb-16 border-b border-crimson-hover">
          {/* LEFT: MISSION & HUMAN TOUCH */}
          <div className="lg:col-span-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <NeuraHostLogo variant="light" height={32} />
                <span className="px-2 py-0.5 rounded-full bg-crimson-deep border border-paper/30 text-xs font-mono text-butter">
                  EST. MUMBAI
                </span>
              </div>
              <p className="font-body text-base text-paper/80 max-w-sm leading-relaxed mb-6">
                Serious hosting infrastructure with an authentic human face. Reliable NVMe servers, honest Indian pricing, and real engineers who answer the phone.
              </p>
              <div className="font-hand text-2xl text-butter rotate-[-2deg]">
                &quot;Servers built to last, not just to bill.&quot;
              </div>
            </div>

            <div className="mt-8 text-xs font-mono text-paper/60 space-y-1">
              <div>{brand.companyName || 'NeuraHost Cloud Networks'}</div>
              {brand.companyAddress && <div>{brand.companyAddress}</div>}
              {brand.gstin && <div>GSTIN: {brand.gstin}</div>}
              {brand.supportEmail && <div>{brand.supportEmail}</div>}
            </div>
          </div>

          {/* RIGHT: NAVIGATION LINK COLUMNS */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            <div>
              <h4 className="font-display font-black text-sm uppercase tracking-wider text-butter mb-4">
                Hosting & Compute
              </h4>
              <ul className="space-y-2.5 font-body text-sm text-paper/80">
                <li><Link href="/shared" className="hover:text-butter transition-colors">Shared Hosting</Link></li>
                <li><Link href="/wordpress" className="hover:text-butter transition-colors">Managed WordPress</Link></li>
                <li><Link href="/vps" className="hover:text-butter transition-colors">NVMe Cloud VPS</Link></li>
                <li><Link href="/dedicated" className="hover:text-butter transition-colors">Dedicated Bare Metal</Link></li>
                <li><Link href="/domains" className="hover:text-butter transition-colors">Domain Names (.in/.com)</Link></li>
                <li><Link href="/ssl" className="hover:text-butter transition-colors">Free SSL & Backups</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-display font-black text-sm uppercase tracking-wider text-butter mb-4">
                Company & Tech
              </h4>
              <ul className="space-y-2.5 font-body text-sm text-paper/80">
                <li><Link href="/datacenters" className="hover:text-butter transition-colors">Data Centres (BOM/BLR)</Link></li>
                <li><Link href="/pricing" className="hover:text-butter transition-colors">Transparent Pricing Policy</Link></li>
                <li><Link href="/migration" className="hover:text-butter transition-colors">Free 24h Migration</Link></li>
                <li><Link href="/status" className="hover:text-butter transition-colors">System Status</Link></li>
                <li><Link href="/about" className="hover:text-butter transition-colors">About Our Engineers</Link></li>
                <li><Link href="/blog" className="hover:text-butter transition-colors">Tech Blog & Benchmarks</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-display font-black text-sm uppercase tracking-wider text-butter mb-4">
                Support & Contact
              </h4>
              <ul className="space-y-2.5 font-body text-sm text-paper/80">
                <li><Link href="/contact" className="hover:text-butter transition-colors">24/7 Mumbai NOC Desk</Link></li>
                <li><Link href="/support" className="hover:text-butter transition-colors">Knowledge Base</Link></li>
                {brand.supportWhatsapp && (
                  <li><a href={`https://wa.me/${brand.supportWhatsapp}`} target="_blank" rel="noreferrer" className="hover:text-butter transition-colors">WhatsApp</a></li>
                )}
                <li><Link href="/terms" className="hover:text-butter transition-colors">Terms of Service</Link></li>
                <li><Link href="/privacy" className="hover:text-butter transition-colors">Privacy & Data Residency</Link></li>
                <li><Link href="/refunds" className="hover:text-butter transition-colors">30-Day Money Back Guarantee</Link></li>
              </ul>
            </div>
          </div>
        </div>

        {/* MASSIVE EDGE-TO-EDGE WORDMARK (TÒPAS SIGNATURE) */}
        <div className="py-8 text-center select-none overflow-hidden">
          <div className="font-display font-black text-[14vw] leading-[0.8] text-paper tracking-tighter uppercase opacity-90 hover:opacity-100 transition-opacity">
            {name}<span className="text-butter">.</span>
          </div>
        </div>

        {/* BOTTOM UTILITY ROW */}
        <div className="flex flex-col sm:flex-row items-center justify-between pt-6 border-t border-crimson-hover text-xs font-mono text-paper/70 gap-4">
          <div className="flex items-center gap-2">
            <span>© {new Date().getFullYear()} {name}.</span>
            <span>{brand.footerText || 'All rights reserved.'}</span>
          </div>

          <div className="flex items-center gap-4">
            <Link href="/status" className="text-paper hover:text-butter transition-colors">
              System status
            </Link>
            <button
              onClick={scrollToTop}
              className="p-2 rounded-full bg-crimson-deep hover:bg-butter hover:text-ink text-paper border border-paper/20 transition-all"
              aria-label="Scroll back to top"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

