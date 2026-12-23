'use client';

import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import Link from 'next/link';
import { Check } from 'lucide-react';
import { useBranding } from '@/components/BrandingProvider';

export default function RefundsPage() {
  const { supportEmail } = useBranding();
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-ink text-xs font-mono font-bold text-crimson mb-4">
            ★ RISK-FREE ASSURANCE
          </div>
          <h1 className="font-display font-black text-4xl sm:text-5xl text-ink uppercase tracking-tight mb-4">
            30-Day Money-Back Guarantee
          </h1>
          <p className="font-mono text-xs text-ink-muted mb-8">
            Simple, honest, and zero hassle.
          </p>

          <div className="prose font-body text-sm text-ink leading-relaxed space-y-6">
            <p className="text-base font-medium text-ink">
              We stand behind our Mumbai infrastructure with absolute confidence. If you aren&apos;t completely satisfied with the speed, uptime, or support of your hosting plan within the first 30 days, we will refund your hosting fees in full.
            </p>

            <h3 className="font-display font-black text-lg uppercase text-ink">What is 100% Refundable</h3>
            <ul className="space-y-2">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-success" />
                <span>All Shared Hosting plans</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-success" />
                <span>All Managed WordPress plans</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-success" />
                <span>Cloud VPS plans (First month fees)</span>
              </li>
            </ul>

            <h3 className="font-display font-black text-lg uppercase text-ink">What is Non-Refundable</h3>
            <p>
              Domain registrations (e.g. `.in`, `.com`) are non-refundable as registry fees are paid directly to registry operators (NIXI / Verisign). However, you retain full 100% legal ownership of your domain name and can point or transfer it freely.
            </p>

            <h3 className="font-display font-black text-lg uppercase text-ink">How to Claim</h3>
            <p>
              Within 30 days of purchase, open a <Link href="/dashboard/tickets" className="text-crimson hover:underline">support ticket</Link> with the department &ldquo;Billing &amp; GST&rdquo;{supportEmail && <> or write to <a href={`mailto:${supportEmail}`} className="text-crimson hover:underline">{supportEmail}</a></>}. Your refund is processed back to your original UPI, RuPay, or card account within 4-7 business days.
            </p>
          </div>
        </div>
      </section>

      <Footer />
      <CartDrawer />
    </div>
  );
}

