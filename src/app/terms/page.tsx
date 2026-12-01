'use client';

import React from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-ink text-xs font-mono font-bold text-crimson mb-4">
            ★ LEGAL CLARITY
          </div>
          <h1 className="font-display font-black text-4xl sm:text-5xl text-ink uppercase tracking-tight mb-4">
            Terms of Service
          </h1>
          <p className="font-mono text-xs text-ink-muted mb-8">
            Last Updated: November 2026 • Written in Plain English
          </p>

          <div className="prose font-body text-sm text-ink leading-relaxed space-y-6">
            <h3 className="font-display font-black text-lg uppercase text-ink">1. Our Core Promise</h3>
            <p>
              We provide rock-solid, high-speed hosting infrastructure from Indian Tier-4 data centres. We guarantee 99.9% network and hardware availability. If we fail our SLA, you receive service credits directly to your account.
            </p>

            <h3 className="font-display font-black text-lg uppercase text-ink">2. Acceptable Use Policy</h3>
            <p>
              You agree not to use our servers for outbound spam, phishing, unauthorized port scanning, denial-of-service (DDoS) attacks, or activities violating Indian law (Information Technology Act, 2000). We protect the IP reputation of our entire subnet vigorously.
            </p>

            <h3 className="font-display font-black text-lg uppercase text-ink">3. Transparent Billing & Indian Taxes</h3>
            <p>
              All prices are billed in Indian Rupees (INR). Applicable Goods & Services Tax (GST @ 18%) is clearly itemized on every invoice. If you provide a valid GSTIN, we issue a B2B tax invoice allowing you to claim input tax credits with the GST Department.
            </p>

            <h3 className="font-display font-black text-lg uppercase text-ink">4. Cancellation & Zero Lock-in</h3>
            <p>
              You are free to cancel your services at any time via your client dashboard with zero penalty or early termination fees. We provide full backups of your data upon request.
            </p>
          </div>
        </div>
      </section>

      <Footer />
      <CartDrawer />
    </div>
  );
}

