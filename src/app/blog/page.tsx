'use client';

import Image from 'next/image';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { ARTICLES } from '@/lib/blog-articles';

export default function BlogListingPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white relative overflow-hidden">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono text-ink-muted mb-6">
            <span className="w-2 h-2 rounded-full bg-crimson" />
            <span>NeuraHost Engineering Blog</span>
          </div>

          <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-6xl text-ink leading-[1.08] tracking-[-0.03em] mb-6">
            Engineering benchmarks &amp; system architecture
          </h1>

          <p className="font-body text-base sm:text-lg text-ink-muted max-w-2xl mx-auto leading-relaxed">
            Written by the systems architects and network engineers operating NeuraHost Tier-4 clusters in Mumbai and Bengaluru.
          </p>
        </div>
      </section>

      {/* ARTICLES LIST */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface">
        <div className="max-w-5xl mx-auto space-y-8">
          {ARTICLES.map((art) => (
            <article
              key={art.slug}
              className="card-clean bg-white border border-hairline rounded-lg overflow-hidden group shadow-sm hover:shadow-card transition-all"
            >
              <div className="grid grid-cols-1 md:grid-cols-12 gap-0">
                {/* REAL ARTICLE THUMBNAIL */}
                <div className="md:col-span-5 relative h-60 md:h-auto bg-neutral-900 overflow-hidden">
                  <Image
                    src={art.image}
                    alt={art.title}
                    fill
                    className="object-cover object-center group-hover:scale-105 transition-transform duration-700"
                    sizes="(max-width: 768px) 100vw, 400px"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent md:hidden" />
                  <div className="absolute top-4 left-4">
                    <span className="px-2.5 py-1 rounded bg-black/70 backdrop-blur-md text-[10px] font-mono text-white border border-white/10 font-bold uppercase tracking-wider">
                      {art.tag}
                    </span>
                  </div>
                </div>

                {/* CONTENT */}
                <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="hidden md:flex items-center gap-2 text-xs font-mono text-ink-muted mb-3">
                      <span className="text-crimson font-semibold uppercase">{art.tag}</span>
                      <span>&bull;</span>
                      <span>{art.date}</span>
                      <span>&bull;</span>
                      <span>{art.readTime}</span>
                    </div>

                    <h2 className="font-display font-bold text-xl sm:text-2xl text-ink tracking-tight mb-3">
                      <Link href={`/blog/${art.slug}`} className="hover:text-crimson transition-colors">
                        {art.title}
                      </Link>
                    </h2>

                    <p className="font-body text-sm text-ink-muted leading-relaxed mb-6">
                      {art.excerpt}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-hairline">
                    <div className="flex items-center gap-3">
                      <div className="relative w-8 h-8 rounded-full overflow-hidden border border-hairline shrink-0">
                        <Image
                          src={art.authorImage}
                          alt={art.author}
                          fill
                          className="object-cover"
                        />
                      </div>
                      <div className="font-mono text-xs">
                        <div className="font-semibold text-ink">{art.author}</div>
                        <div className="text-[10px] text-ink-muted">{art.role}</div>
                      </div>
                    </div>

                    <Link
                      href={`/blog/${art.slug}`}
                      className="inline-flex items-center gap-1.5 font-body font-semibold text-xs text-crimson hover:text-crimson-hover"
                    >
                      <span>Read article</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <Footer />
      <CartDrawer />
    </div>
  );
}
