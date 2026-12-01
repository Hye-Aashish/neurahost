'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ChevronDown, ArrowRight, ShieldCheck, CheckCircle2 } from 'lucide-react';

const FAQS = [
  {
    q: 'How does your free 24-hour site migration work?',
    a: 'Free migration is exclusively included when moving your website, databases, and emails FROM any external provider TO an active NeuraHost plan. Once you join NeuraHost, submit your source host credentials and our Mumbai engineers handle the complete inbound transfer with zero downtime. (Note: We only provide migration onto NeuraHost, not to external third-party platforms.)',
  },
  {
    q: 'What is your 99.99% hardware SLA guarantee?',
    a: 'We guarantee 99.99% hardware and power availability backed by financial SLA credits. In the unlikely event of unannounced hardware downtime, service credits are automatically applied to your next monthly invoice according to our published SLA schedule.',
  },
  {
    q: 'How does the 18% GST Input Tax Credit (ITC) work?',
    a: 'Enter your company GSTIN during checkout. An itemized B2B tax invoice is generated immediately with your registered business name, address, and GSTIN. You can claim full 18% input credit against your monthly GST filing in India.',
  },
  {
    q: 'Do your hosting renewal rates jump after the first year?',
    a: 'No. Unlike traditional hosting providers that offer misleading introductory discounts and hike renewals by 300%, NeuraHost operates on standard pricing. The renewal rate for your plan is the same standard rate published on our pricing page.',
  },
  {
    q: 'What payment methods do you support in India?',
    a: 'We support instant UPI (QR code scan and intent), RuPay, Visa, Mastercard, and corporate NetBanking via certified payment gateways. Invoices are settled instantly with automated receipt generation.',
  },
  {
    q: 'Do you offer a money-back guarantee?',
    a: 'Yes. All shared hosting and managed WordPress plans come with an unconditional 30-day money-back guarantee. If you are not satisfied with performance or support, request a full refund within 30 days.',
  },
];

export default function FaqAndCtaBand() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggleFaq = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <>
      {/* 1. FAQ ACCORDION SECTION (Alternating Clean White Surface) */}
      <section className="py-24 bg-white border-b border-hairline">
        <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-14">
            <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-2">
              Common Questions
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-ink tracking-tight mb-3">
              Frequently asked questions
            </h2>
            <p className="font-body text-base sm:text-lg text-ink-muted">
              Everything you need to know about our Indian data centers, migration, and billing.
            </p>
          </div>

          <div className="max-w-3xl space-y-3">
            {FAQS.map((faq, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={idx}
                  className="rounded-lg border border-hairline bg-neutral-surface/60 overflow-hidden transition-colors hover:border-ink/20"
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    className="w-full p-5 text-left flex items-center justify-between gap-4 font-semibold text-ink hover:text-crimson transition-colors"
                  >
                    <span className="text-sm sm:text-base">{faq.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-ink-muted shrink-0 transition-transform duration-150 ${
                        isOpen ? 'rotate-180 text-crimson' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 text-sm text-ink-muted leading-relaxed font-body border-t border-hairline/60 pt-3">
                      {faq.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. FINAL CTA BAND (Light Tint #FCEEF1 / #F6F7F8, NOT Crimson!) */}
      <section className="py-20 bg-crimson-tint/40 border-b border-hairline">
        <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl mx-auto text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-hairline text-xs font-mono text-crimson font-medium mb-4">
              <ShieldCheck className="w-3.5 h-3.5" />
              99.99% SLA • Tier-4 Mumbai & Bengaluru • 30-Day Money-Back
            </span>

            <h2 className="font-display font-bold text-3xl sm:text-4xl lg:text-5xl text-ink tracking-tight mb-4">
              Ready to deploy on serious infrastructure?
            </h2>

            <p className="font-body text-base sm:text-lg text-ink-muted max-w-xl mx-auto mb-8">
              Launch high-performance NVMe cloud hosting, WordPress, or dedicated bare-metal in under 45 seconds.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4">
              <Link href="/pricing" className="btn-primary">
                <span>View all plans</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link href="/contact" className="btn-secondary">
                <span>Talk to an engineer</span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

