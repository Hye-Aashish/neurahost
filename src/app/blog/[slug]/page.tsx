'use client';

import React from 'react';
import Image from 'next/image';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import Link from 'next/link';
import { ArrowLeft, Clock, Calendar, Share2, Check, ArrowRight } from 'lucide-react';

export default function SingleArticlePage({ params }: { params: { slug: string } }) {
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      <article className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white">
        <div className="max-w-3xl mx-auto">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-crimson hover:underline mb-8"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Engineering Blog</span>
          </Link>

          <div className="flex items-center gap-2.5 text-xs font-mono text-ink-muted mb-4">
            <span className="px-2.5 py-0.5 rounded-full bg-crimson-tint text-crimson font-medium">
              Architecture &amp; Benchmarks
            </span>
            <span>&bull;</span>
            <span>November 2026</span>
            <span>&bull;</span>
            <span>6 min read</span>
          </div>

          <h1 className="font-display font-extrabold text-3xl sm:text-5xl text-ink leading-[1.08] tracking-[-0.03em] mb-6">
            Why we swapped public cloud hyper-scalers for physical bare metal in Mumbai
          </h1>

          <div className="flex items-center gap-3.5 p-4 rounded-lg bg-neutral-surface border border-hairline mb-8">
            <div className="relative w-11 h-11 rounded-full overflow-hidden border border-hairline shrink-0">
              <Image
                src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80"
                alt="Arvind Sharma"
                fill
                className="object-cover"
              />
            </div>
            <div>
              <div className="font-display font-bold text-sm text-ink">Arvind Sharma</div>
              <div className="font-mono text-xs text-ink-muted">Chief Systems Architect, NeuraHost Mumbai NOC</div>
            </div>
          </div>

          {/* REAL ARTICLE HERO BANNER */}
          <div className="relative h-72 sm:h-96 w-full rounded-lg overflow-hidden border border-hairline mb-10">
            <Image
              src="https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=1200&q=80"
              alt="Tier-4 Datacenter Server Corridor BOM-1"
              fill
              className="object-cover object-center"
              priority
            />
          </div>

          {/* ARTICLE CONTENT */}
          <div className="font-body text-base text-ink leading-relaxed space-y-6">
            <p className="text-lg text-ink font-medium leading-relaxed">
              For the past decade, Indian engineering teams were told a convenient myth: that modern production architecture requires deploying everything on a foreign hyperscale cloud. Swipe a corporate credit card, accept \$0.09 per gigabyte bandwidth egress markups, and pray your virtual CPU does not get throttled during Diwali flash sales.
            </p>

            <h2 className="font-display font-bold text-2xl text-ink tracking-tight pt-4">
              1. The invisible tax of hypervisor steal time
            </h2>
            <p>
              When you purchase a standard &ldquo;compute instance&rdquo; from public cloud monopolies, you rarely get an isolated physical CPU core. You get fractional time slices on an oversubscribed hypervisor. During evening peak hours across India (8:00 PM – 11:30 PM IST), when concurrent transactions spike, your virtual machine suffers from measurable <strong>CPU steal time</strong>.
            </p>
            <p>
              Your database queries wait in an invisible queue. Your Time-To-First-Byte (TTFB) doubles. And when you submit an emergency ticket, a level-1 chatbot suggests you upgrade to a tier priced 4x higher.
            </p>

            <div className="p-5 rounded-lg bg-neutral-surface border-l-4 border-crimson font-mono text-xs text-ink-muted my-6">
              <strong className="text-ink block mb-1">Empirical Benchmark (PostgreSQL Query Suite, 5,000 req/sec):</strong>
              Public Cloud Multi-Tenant VM: 214ms p99 latency (14.2% CPU steal)<br />
              NeuraHost Bare-Metal AMD EPYC (Mumbai BOM-1): 18ms p99 latency (0.0% CPU steal)
            </div>

            <h2 className="font-display font-bold text-2xl text-ink tracking-tight pt-4">
              2. Bandwidth egress extortion vs. Local NIXI peering
            </h2>
            <p>
              In India, high-speed fiber transit is widely available through Tata Communications, Jio, and Airtel. Yet foreign clouds continue charging Indian developers \$0.08 to \$0.11 per gigabyte for outbound traffic. A single 10TB data backup or media streaming payload can rack up hundreds of thousands of rupees in surprise egress fees.
            </p>
            <p>
              At NeuraHost, we peer directly with the National Internet Exchange of India (NIXI) in Mumbai and Bengaluru at 400 Gbps. Egress traffic within India stays on Indian dark fiber loops, resulting in sub-2ms network latency and zero bandwidth penalties.
            </p>

            <h2 className="font-display font-bold text-2xl text-ink tracking-tight pt-4">
              3. The verdict: Dedicated steel wins every time
            </h2>
            <p>
              Unless you need to auto-scale from 10 to 100,000 nodes within 12 seconds, running predictable production workloads on bare-metal hardware saves between 40% to 65% in total cost of ownership while providing consistent, unthrottled performance.
            </p>
          </div>

          <div className="mt-12 pt-8 border-t border-hairline flex flex-col sm:flex-row items-center justify-between gap-4">
            <Link href="/dedicated" className="btn-primary">
              <span>View AMD EPYC Bare Metal Servers</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="/blog" className="btn-secondary">
              <span>Back to all articles</span>
            </Link>
          </div>
        </div>
      </article>

      <Footer />
      <CartDrawer />
    </div>
  );
}
