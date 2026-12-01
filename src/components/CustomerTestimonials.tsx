'use client';

import React, { useState, useEffect, useRef } from 'react';
import Image from 'next/image';
import { Star, ShieldCheck, ChevronLeft, ChevronRight, Quote, TrendingDown, Clock, Receipt, Server, Zap, CheckCircle2 } from 'lucide-react';

const TESTIMONIALS = [
  {
    highlight: '84% Cost Reduction · 38ms TTFB',
    highlightIcon: TrendingDown,
    quote:
      'We migrated 42 WooCommerce stores from AWS EC2 Mumbai to NeuraHost Business Pro. Our average TTFB dropped from 580ms to 38ms, and server expenditure dropped by 84%. Zero downtime during the entire festive Diwali sale rush.',
    author: 'Vikramaditya Sharma',
    role: 'Chief Technology Officer',
    company: 'UrbanBazaar Retail',
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=150&q=80',
    location: 'Mumbai, Maharashtra',
    stack: 'LiteSpeed • Redis • BOM-1',
    metric: '42 Stores Migrated',
  },
  {
    highlight: '3-Minute Response at 2:40 AM',
    highlightIcon: Clock,
    quote:
      'Finding an Indian host that understands BGP routing and doesn’t hide behind script readers is rare. When our fintech API had a traffic surge at 2:40 AM, a senior engineer replied on WhatsApp in 3 minutes and optimized our NIXI transit routing live.',
    author: 'Sneha Narang',
    role: 'VP of Engineering',
    company: 'PayIndic Labs',
    image: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=150&q=80',
    location: 'Bengaluru, Karnataka',
    stack: 'Dedicated AMD EPYC • BLR-1',
    metric: '99.999% API Uptime',
  },
  {
    highlight: 'Instant 18% GST Input Credit',
    highlightIcon: Receipt,
    quote:
      'The 18% GST tax invoice with clean GSTIN filing saves our finance team hours every month. Big global clouds make Indian tax credits bureaucratic. NeuraHost delivers compliant B2B tax invoices instantly on the 1st of every month.',
    author: 'Rohan Deshmukh',
    role: 'Co-Founder & CEO',
    company: 'SaaSForge Technologies',
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=150&q=80',
    location: 'Pune, Maharashtra',
    stack: 'Cloud VPS • NVMe RAID-10',
    metric: 'Seamless CA Invoicing',
  },
  {
    highlight: '80+ Agency Portals Isolated',
    highlightIcon: Server,
    quote:
      'Our agency manages 80+ client production sites. Staging environments, automatic daily offsite backups, and true isolated resources mean we never worry about noisy neighbors crashing our client databases during traffic spikes.',
    author: 'Ananya Roy',
    role: 'Head of Web Operations',
    company: 'Digital Matrix Agency',
    image: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=150&q=80',
    location: 'Delhi NCR',
    stack: 'Managed Cloud Cluster',
    metric: '80+ Managed Sites',
  },
  {
    highlight: 'Zero Single-Point-of-Failure',
    highlightIcon: Zap,
    quote:
      'Our payment gateway backend requires strict low-jitter compute. Having dedicated AMD hardware racked directly in Mumbai with 10Gbps redundant uplink gave us benchmark speeds 3x faster than our previous shared VPS.',
    author: 'Karthik Sundaram',
    role: 'Lead Infrastructure Architect',
    company: 'FinVeda Tech Solutions',
    image: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=150&q=80',
    location: 'Chennai, Tamil Nadu',
    stack: 'Bare-Metal Array • BOM-1',
    metric: '3x Lower Jitter',
  },
  {
    highlight: '1.2M Daily API Hits Managed',
    highlightIcon: CheckCircle2,
    quote:
      'We scale dynamically during live product launches. LiteSpeed cache and Redis object caching keep memory consumption below 30% even when 25,000 concurrent visitors hit our checkout funnel simultaneously.',
    author: 'Meera Krishnan',
    role: 'Product Lead',
    company: 'QuickScale Media',
    image: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=150&q=80',
    location: 'Hyderabad, Telangana',
    stack: 'Managed WordPress Cluster',
    metric: '25k Live Concurrency',
  },
];

export default function CustomerTestimonials() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  // Detect screen size for responsive slide step
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const maxIndex = isMobile ? TESTIMONIALS.length - 1 : TESTIMONIALS.length - 2;

  // Auto-advance slider every 5 seconds when not paused
  useEffect(() => {
    if (isPaused) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
    }, 5000);
    return () => clearInterval(interval);
  }, [isPaused, maxIndex]);

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev <= 0 ? maxIndex : prev - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
  };

  return (
    <section className="py-24 bg-neutral-surface border-b border-hairline overflow-hidden">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
        {/* SECTION HEADER & SLIDER CONTROLS */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-14 gap-6">
          <div className="max-w-2xl">
            <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-2">
              Customer Experiences
            </div>
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-ink tracking-tight mb-3">
              Trusted by engineering teams across India
            </h2>
            <p className="font-body text-base sm:text-lg text-ink-muted">
              Over 12,000 businesses, SaaS founders, and development agencies rely on NeuraHost infrastructure daily.
            </p>
          </div>

          {/* SLIDER NAVIGATION BUTTONS & COUNTER */}
          <div className="flex items-center gap-3 self-start md:self-auto shrink-0">
            {/* Slide Index Pill */}
            <div className="px-3 py-1.5 rounded-md bg-white border border-hairline font-mono text-xs text-ink-muted font-medium">
              <span className="text-ink font-bold">{currentIndex + 1}</span> / {maxIndex + 1}
            </div>

            {/* Prev Button */}
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous testimonials"
              className="w-10 h-10 rounded-md bg-white border border-hairline hover:border-ink hover:text-crimson text-ink flex items-center justify-center transition-all duration-150 shadow-xs active:scale-95"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Next Button */}
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next testimonials"
              className="w-10 h-10 rounded-md bg-white border border-hairline hover:border-ink hover:text-crimson text-ink flex items-center justify-center transition-all duration-150 shadow-xs active:scale-95"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* SLIDING CAROUSEL CONTAINER */}
        <div
          className="relative"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
        >
          <div className="overflow-hidden">
            <div
              className="flex transition-transform duration-500 ease-out"
              style={{
                transform: `translateX(-${currentIndex * (isMobile ? 100 : 50)}%)`,
              }}
            >
              {TESTIMONIALS.map((t, idx) => {
                const HighlightIcon = t.highlightIcon;

                return (
                  <div
                    key={idx}
                    className={`px-3 shrink-0 transition-opacity duration-300 ${
                      isMobile ? 'w-full' : 'w-1/2'
                    }`}
                  >
                    <div className="card-clean p-6 sm:p-8 flex flex-col justify-between bg-white rounded-xl border border-hairline shadow-sm hover:shadow-card hover:border-crimson/30 transition-all duration-200 h-full">
                      <div>
                        {/* TOP BAR: RATING & HIGHLIGHT CHIP */}
                        <div className="flex flex-wrap items-center justify-between gap-2 mb-4 pb-4 border-b border-hairline/80">
                          {/* 5-Star Rating */}
                          <div className="flex items-center gap-1 text-amber-400">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star key={i} className="w-4 h-4 fill-amber-400 text-amber-400" />
                            ))}
                            <span className="font-mono text-xs font-bold text-ink ml-1.5">5.0</span>
                          </div>

                          {/* Concrete Metric Highlight Badge */}
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-neutral-surface border border-hairline text-xs font-mono font-medium text-ink">
                            <HighlightIcon className="w-3.5 h-3.5 text-crimson shrink-0" />
                            <span>{t.highlight}</span>
                          </div>
                        </div>

                        {/* TESTIMONIAL QUOTE */}
                        <p className="text-sm sm:text-base text-ink leading-relaxed mb-6 font-body">
                          &ldquo;{t.quote}&rdquo;
                        </p>
                      </div>

                      {/* AUTHOR & CLIENT VERIFICATION FOOTER */}
                      <div className="pt-4 border-t border-hairline flex items-center justify-between gap-3">
                        {/* Author Profile */}
                        <div className="flex items-center gap-3">
                          <div className="relative w-11 h-11 rounded-full overflow-hidden border border-hairline shrink-0 shadow-xs">
                            <Image
                              src={t.image}
                              alt={t.author}
                              fill
                              className="object-cover"
                            />
                          </div>
                          <div>
                            <h3 className="text-sm font-semibold text-ink leading-tight">
                              {t.author}
                            </h3>
                            <p className="text-xs text-ink-muted mt-0.5">
                              {t.role}, <span className="font-medium text-ink">{t.company}</span>
                            </p>
                            <span className="text-[11px] font-mono text-ink-subtle block sm:hidden mt-0.5">
                              {t.location}
                            </span>
                          </div>
                        </div>

                        {/* Verified Badge & Architecture Details */}
                        <div className="text-right shrink-0">
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-success bg-success-bg px-2.5 py-0.5 rounded border border-success/20">
                            <ShieldCheck className="w-3 h-3 stroke-[2.5]" />
                            <span>Verified Client</span>
                          </span>
                          <div className="text-[11px] font-mono text-ink-muted mt-1 hidden sm:block">
                            {t.stack}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* PAGINATION DOTS */}
          <div className="flex items-center justify-center gap-2 mt-8">
            {Array.from({ length: maxIndex + 1 }).map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setCurrentIndex(i)}
                aria-label={`Go to slide ${i + 1}`}
                className={`h-2 rounded-full transition-all duration-300 ${
                  currentIndex === i ? 'w-8 bg-crimson' : 'w-2 bg-hairline hover:bg-ink-muted'
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
