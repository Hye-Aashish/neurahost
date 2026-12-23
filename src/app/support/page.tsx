'use client';

import { useState } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import { Search, Server, CreditCard, Shield, Terminal, MessageSquare } from 'lucide-react';
import Link from 'next/link';

import { useBranding } from '@/components/BrandingProvider';
import { HELP_ARTICLES } from '@/lib/help-articles';

const CATEGORIES = [
  { icon: Server, title: 'cPanel & Web Hosting', articles: HELP_ARTICLES.hosting },
  { icon: Terminal, title: 'WordPress & Caching', articles: HELP_ARTICLES.wordpress },
  { icon: Shield, title: 'Cloud VPS & Bare Metal', articles: HELP_ARTICLES.servers },
  { icon: CreditCard, title: 'Billing & 18% GST Invoices', articles: HELP_ARTICLES.billing },
];
export default function SupportPage() {
  const { supportWhatsapp } = useBranding();
  const [searchQuery, setSearchQuery] = useState('');
  const query = searchQuery.trim().toLowerCase();

  const filteredCategories = CATEGORIES.map((cat) => ({
    ...cat,
    articles: cat.articles.filter(
      (art) => `${cat.title} ${art.title} ${art.steps.join(' ')}`.toLowerCase().includes(query)
    ),
  })).filter((cat) => cat.articles.length > 0);

  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white relative overflow-hidden">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono text-ink-muted mb-6">
            <span className="w-2 h-2 rounded-full bg-crimson" />
            <span>Knowledge Base &amp; NOC Helpdesk</span>
          </div>

          <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-6xl text-ink leading-[1.08] tracking-[-0.03em] mb-6">
            How can our engineering team assist you?
          </h1>

          <p className="font-body text-base sm:text-lg text-ink-muted max-w-2xl mx-auto leading-relaxed mb-8">
            Short, step-by-step answers to common questions. If yours is missing, open a ticket.
          </p>

          {/* SEARCH BAR */}
          <div className="relative max-w-xl mx-auto">
            <div className="flex items-center h-13 px-4 bg-white rounded-lg border border-hairline shadow-sm focus-within:border-crimson focus-within:ring-1 focus-within:ring-crimson transition-all">
              <Search className="w-5 h-5 text-ink-muted mr-3 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search error codes, cPanel, SSL, DNS, SSH, GST..."
                className="w-full bg-transparent font-body text-base text-ink focus:outline-none placeholder:text-ink-subtle"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="text-xs font-mono text-ink-muted hover:text-ink"
                >
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* CATEGORIES GRID */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface">
        <div className="max-w-site mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {filteredCategories.length === 0 && (
              <p className="text-sm text-ink-muted">
                Nothing found for &ldquo;{searchQuery}&rdquo;. <Link href="/contact" className="text-crimson hover:underline">Ask us</Link>.
              </p>
            )}
            {filteredCategories.map((cat, i) => {
              const Icon = cat.icon;
              return (
                <div key={i} className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-lg shadow-sm">
                  <div className="flex items-center justify-between pb-4 border-b border-hairline mb-5">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-md bg-crimson-tint flex items-center justify-center text-crimson">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="font-display font-bold text-lg text-ink">
                          {cat.title}
                        </h2>
                        <span className="text-xs font-mono text-ink-muted">
                          {cat.articles.length} {cat.articles.length === 1 ? 'article' : 'articles'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <ul className="space-y-3">
                    {cat.articles.map((art, artIdx) => (
                      <li key={artIdx}>
                        <details className="group rounded-md hover:bg-neutral-surface open:bg-neutral-surface">
                          <summary className="p-2.5 cursor-pointer text-sm text-ink group-hover:text-crimson">{art.title}</summary>
                          <ol className="list-decimal pl-9 pr-3 pb-3 space-y-1.5 text-sm text-ink-muted">
                            {art.steps.map((step) => <li key={step} className="break-words">{step}</li>)}
                          </ol>
                        </details>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* DIRECT ESCALATION BANNER */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-white border-b border-hairline">
        <div className="max-w-4xl mx-auto p-8 rounded-lg bg-neutral-surface border border-hairline flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="font-display font-bold text-xl text-ink mb-1">
              Need immediate technical help from a live engineer?
            </h3>
            <p className="font-body text-sm text-ink-muted">
              Open a ticket and our team replies there.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {supportWhatsapp && <a
              href={`https://wa.me/${supportWhatsapp}`}
              target="_blank"
              rel="noreferrer"
              className="btn-primary"
            >
              <MessageSquare className="w-4 h-4" />
              <span>WhatsApp</span>
            </a>}
            <Link href="/contact" className="btn-secondary">
              <span>Open Ticket</span>
            </Link>
          </div>
        </div>
      </section>

      <Footer />
      <CartDrawer />
    </div>
  );
}
