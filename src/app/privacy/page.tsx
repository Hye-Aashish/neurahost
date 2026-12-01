'use client';

import React from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-ink text-xs font-mono font-bold text-crimson mb-4">
            ★ DATA SOVEREIGNTY
          </div>
          <h1 className="font-display font-black text-4xl sm:text-5xl text-ink uppercase tracking-tight mb-4">
            Privacy & Data Residency
          </h1>
          <p className="font-mono text-xs text-ink-muted mb-8">
            Compliant with Digital Personal Data Protection (DPDP) Act, 2023 • India Soil Guarantee
          </p>

          <div className="prose font-body text-sm text-ink leading-relaxed space-y-6">
            <h3 className="font-display font-black text-lg uppercase text-ink">1. Strict Indian Data Residency</h3>
            <p>
              Your data, database backups, logs, and customer records remain physically within Indian borders at our Mumbai (BOM-1) and Bengaluru (BLR-1) facilities. We never route or mirror your private data across foreign jurisdictions without your explicit command.
            </p>

            <h3 className="font-display font-black text-lg uppercase text-ink">2. Zero Telemarketing or Contact Selling</h3>
            <p>
              We never sell, rent, or trade your contact information, phone numbers, or domain registration data. Free WHOIS Privacy Protection is permanently enabled by default for all domain owners.
            </p>

            <h3 className="font-display font-black text-lg uppercase text-ink">3. Data Retention & Erasure</h3>
            <p>
              When you terminate a service or delete a container, all associated drive sectors are cryptographically scrubbed and sanitized according to DoD 5220.22-M guidelines within 14 calendar days.
            </p>
          </div>
        </div>
      </section>

      <Footer />
      <CartDrawer />
    </div>
  );
}

