'use client';

import React, { useState } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import { Search, BookOpen, Server, CreditCard, Shield, Terminal, ArrowRight, HelpCircle, MessageSquare, Phone } from 'lucide-react';
import Link from 'next/link';

const CATEGORIES = [
  {
    icon: Server,
    title: 'cPanel & Web Hosting',
    count: '18 articles',
    articles: [
      'How to connect your custom domain to NeuraHost',
      'Configuring free automated Let’s Encrypt SSL',
      'Creating professional email addresses in cPanel',
      'Uploading website files via SFTP / File Manager',
    ],
  },
  {
    icon: Terminal,
    title: 'WordPress & Caching',
    count: '14 articles',
    articles: [
      'Enabling LiteSpeed Cache and Redis object cache',
      'Creating a 1-click staging copy for safe plugin testing',
      'Resolving WordPress memory limit errors (wp-config.php)',
      'Optimizing WooCommerce database tables',
    ],
  },
  {
    icon: Shield,
    title: 'Cloud VPS & Bare Metal',
    count: '22 articles',
    articles: [
      'Accessing your VPS via SSH using Ed25519 keys',
      'Configuring UFW firewall and fail2ban protection',
      'Setting up automated hourly snapshots',
      'Mounting extra NVMe block storage volumes',
    ],
  },
  {
    icon: CreditCard,
    title: 'Billing & 18% GST Invoices',
    count: '9 articles',
    articles: [
      'How to download official Indian GST tax invoices',
      'Updating your company GSTIN for tax credits',
      'Switching between UPI, Cards, and NetBanking',
      '30-Day Money-Back Guarantee claim process',
    ],
  },
];

export default function SupportPage() {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredCategories = CATEGORIES.map((cat) => ({
    ...cat,
    articles: cat.articles.filter(
      (art) =>
        art.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cat.title.toLowerCase().includes(searchQuery.toLowerCase())
    ),
  })).filter((cat) => cat.articles.length > 0 || !searchQuery);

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
            Documentation, step-by-step tutorials, and server diagnostics written by senior systems engineers. Zero bot fluff.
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
                          {cat.count}
                        </span>
                      </div>
                    </div>
                  </div>

                  <ul className="space-y-3">
                    {cat.articles.map((art, artIdx) => (
                      <li key={artIdx}>
                        <Link
                          href="/contact"
                          className="flex items-center justify-between p-2.5 rounded-md hover:bg-neutral-surface transition-colors text-xs sm:text-sm text-ink group"
                        >
                          <span className="group-hover:text-crimson transition-colors">
                            {art}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-ink-muted group-hover:text-crimson group-hover:translate-x-0.5 transition-all shrink-0 ml-2" />
                        </Link>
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
              Our 24/7 Mumbai NOC shift lead responds on WhatsApp in under 11 minutes.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <a
              href="https://wa.me/919876543210"
              target="_blank"
              rel="noreferrer"
              className="btn-primary"
            >
              <MessageSquare className="w-4 h-4" />
              <span>WhatsApp Desk</span>
            </a>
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
