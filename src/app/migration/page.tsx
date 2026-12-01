'use client';

import React, { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import {
  ShieldCheck,
  ArrowRight,
  Send,
  CheckCircle2,
  Clock,
  Server,
  Database,
  Lock,
  AlertCircle,
} from 'lucide-react';
import { ServiceNode } from '@/lib/db';

export default function MigrationPage() {
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [createdTicketId, setCreatedTicketId] = useState<string | null>(null);
  const [activeServices, setActiveServices] = useState<ServiceNode[]>([]);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [formData, setFormData] = useState({
    domain: '',
    currentHost: '',
    destinationTarget: '',
    controlPanel: 'cpanel',
    username: '',
    password: '',
    email: '',
    notes: '',
    confirmInboundOnly: true,
  });

  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((authData) => {
        if (authData.authenticated && authData.user) {
          setIsAuthenticated(true);
          setFormData((prev) => ({
            ...prev,
            email: authData.user.email || prev.email,
          }));

          fetch('/api/services')
            .then((sr) => sr.json())
            .then((sData) => {
              if (sData.success && Array.isArray(sData.services) && sData.services.length > 0) {
                setActiveServices(sData.services);
                setFormData((prev) => ({
                  ...prev,
                  destinationTarget: `${sData.services[0].domain} (${sData.services[0].ip})`,
                }));
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!formData.confirmInboundOnly) {
      setErrorMsg('Please confirm that this migration is inbound to NeuraHost only.');
      return;
    }

    if (!formData.destinationTarget.trim()) {
      setErrorMsg('Please specify your NeuraHost Order ID or destination server.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/migrations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userEmail: formData.email,
          domain: formData.domain,
          currentHost: formData.currentHost,
          destinationTarget: formData.destinationTarget,
          controlPanel: formData.controlPanel,
          username: formData.username,
          notes: formData.notes,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setCreatedTicketId(data.ticket?.id || `MIG-${Date.now().toString().slice(-4)}`);
        setSubmitted(true);
      } else {
        setErrorMsg(data.error || 'Failed to log migration request. Please try again.');
      }
    } catch {
      setErrorMsg('Network error submitting migration request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white relative overflow-hidden">
        <div className="max-w-site mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono text-ink-muted mb-6">
              <span className="w-2 h-2 rounded-full bg-crimson" />
              <span>EXCLUSIVELY FOR NEURAHOST CUSTOMERS • 100% FREE INBOUND</span>
            </div>

            <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-6xl text-ink leading-[1.08] tracking-[-0.03em] mb-6">
              Free inbound migration onto NeuraHost
            </h1>

            <p className="font-body text-base sm:text-lg text-ink-muted max-w-xl leading-relaxed mb-6">
              When you join NeuraHost, moving your site, databases, and emails from GoDaddy, Hostinger, AWS, DigitalOcean, or any external host <strong>onto our platform is 100% free</strong> with zero downtime.
            </p>

            {/* STRICT PLATFORM POLICY CALLOUT */}
            <div className="p-4 rounded-xl bg-crimson-tint/30 border border-crimson/20 mb-8 max-w-xl flex items-start gap-3">
              <Lock className="w-4 h-4 text-crimson shrink-0 mt-0.5" />
              <div className="text-xs font-body text-ink leading-relaxed">
                <strong className="text-crimson font-semibold block mb-0.5">
                  Platform Exclusivity Policy:
                </strong>
                We provide migration services <strong>exclusively for customers joining NeuraHost</strong> (external host → NeuraHost). We do not offer migration services to external third-party platforms.
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-ink-muted">
              <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-neutral-surface border border-hairline">
                <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                12,400+ Inbound Transfers Done
              </span>
              <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-neutral-surface border border-hairline">
                <Clock className="w-3.5 h-3.5 text-crimson" />
                Completed Within 24 Hours
              </span>
            </div>
          </div>

          {/* REAL INFRASTRUCTURE MIGRATION PIPELINE ARTWORK */}
          <div className="lg:col-span-5 flex justify-center">
            <div className="w-full max-w-lg card-clean overflow-hidden rounded-2xl bg-[#F4F6F8] border border-hairline shadow-card group">
              <div className="relative aspect-[16/10] w-full overflow-hidden">
                <Image
                  src="/images/services/migration-hero.jpg"
                  alt="NeuraHost Zero-Downtime Inbound Migration Pipeline"
                  fill
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-700"
                  sizes="(max-width: 768px) 100vw, 540px"
                  priority
                />
                <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/90 backdrop-blur-md text-[10px] font-mono font-semibold text-ink border border-hairline shadow-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    INBOUND TO NEURAHOST ONLY
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-crimson text-[10px] font-mono text-white font-semibold shadow-xs">
                    0 Byte Data Loss
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MIGRATION REQUEST FORM */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface">
        <div className="max-w-2xl mx-auto">
          <div className="card-clean p-8 bg-white border border-hairline rounded-lg shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-hairline mb-6">
              <div>
                <h2 className="font-display font-bold text-xl sm:text-2xl text-ink tracking-tight">
                  Request Free Inbound Migration
                </h2>
                <p className="font-body text-xs sm:text-sm text-ink-muted mt-1">
                  Exclusively for transferring your site onto your NeuraHost server.
                </p>
              </div>
              {!isAuthenticated && (
                <Link
                  href="/pricing"
                  className="text-xs font-mono font-semibold text-crimson hover:underline shrink-0 flex items-center gap-1"
                >
                  <span>Need a NeuraHost Plan? &rarr;</span>
                </Link>
              )}
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-md bg-rose-50 border border-rose-200 text-rose-700 text-xs font-mono flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {submitted ? (
              <div className="p-6 rounded-lg bg-neutral-surface border border-hairline text-center space-y-3">
                <CheckCircle2 className="w-10 h-10 text-success mx-auto" />
                <h3 className="font-display font-bold text-lg text-ink">
                  Inbound Migration Queued ({createdTicketId})
                </h3>
                <p className="font-body text-xs sm:text-sm text-ink-muted max-w-md mx-auto">
                  Your transfer from <strong>{formData.currentHost}</strong> to your NeuraHost server (<strong>{formData.destinationTarget}</strong>) is logged. Our engineers will email <strong>{formData.email}</strong> with a staging verification link before switching DNS.
                </p>
                <div className="pt-2 flex flex-wrap justify-center gap-3">
                  <Link href="/dashboard/tickets" className="btn-primary h-9 px-4 text-xs inline-flex items-center gap-1.5">
                    <span>Track in Support Tickets</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    onClick={() => setSubmitted(false)}
                    className="btn-secondary h-9 px-4 text-xs"
                  >
                    Submit another migration
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* DESTINATION NEURAHOST SERVER / PLAN */}
                <div className="p-4 rounded-lg bg-neutral-surface border border-hairline space-y-2">
                  <label className="block text-xs font-mono text-ink font-bold uppercase flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5 text-crimson" />
                    <span>Destination NeuraHost Server / Order ID *</span>
                  </label>

                  {activeServices.length > 0 ? (
                    <select
                      required
                      value={formData.destinationTarget}
                      onChange={(e) => setFormData({ ...formData, destinationTarget: e.target.value })}
                      className="w-full h-11 px-3.5 rounded-md border border-hairline bg-white text-sm text-ink font-mono focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson cursor-pointer"
                    >
                      {activeServices.map((srv) => (
                        <option key={srv.id} value={`${srv.domain} (${srv.ip})`}>
                          {srv.domain} — {srv.planName} ({srv.ip})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="space-y-1.5">
                      <input
                        type="text"
                        required
                        value={formData.destinationTarget}
                        onChange={(e) => setFormData({ ...formData, destinationTarget: e.target.value })}
                        placeholder="e.g. Order #NH-2026-48120 or yourbrand.in on NeuraHost"
                        className="w-full h-11 px-3.5 rounded-md border border-hairline bg-white text-sm text-ink font-mono focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson"
                      />
                      <p className="text-[11px] font-body text-ink-muted">
                        Haven&apos;t ordered your NeuraHost server yet?{' '}
                        <Link href="/pricing" className="text-crimson font-semibold hover:underline">
                          Choose a hosting plan first &rarr;
                        </Link>
                      </p>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-mono text-ink-muted mb-1.5 uppercase font-medium">
                      Website Domain to Migrate *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.domain}
                      onChange={(e) => setFormData({ ...formData, domain: e.target.value })}
                      placeholder="yourbrand.in"
                      className="w-full h-11 px-3.5 rounded-md border border-hairline bg-white text-sm text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-ink-muted mb-1.5 uppercase font-medium">
                      Current External Host *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.currentHost}
                      onChange={(e) => setFormData({ ...formData, currentHost: e.target.value })}
                      placeholder="e.g. GoDaddy, Hostinger, AWS"
                      className="w-full h-11 px-3.5 rounded-md border border-hairline bg-white text-sm text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-mono text-ink-muted mb-1.5 uppercase font-medium">
                      Source Control Panel
                    </label>
                    <select
                      value={formData.controlPanel}
                      onChange={(e) => setFormData({ ...formData, controlPanel: e.target.value })}
                      className="w-full h-11 px-3.5 rounded-md border border-hairline bg-white text-sm text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson cursor-pointer"
                    >
                      <option value="cpanel">cPanel / WHM</option>
                      <option value="plesk">Plesk</option>
                      <option value="directadmin">DirectAdmin</option>
                      <option value="wordpress">WordPress WP-Admin</option>
                      <option value="ssh">Custom Root SSH / SFTP</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-ink-muted mb-1.5 uppercase font-medium">
                      Your Notification Email *
                    </label>
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      placeholder="admin@yourbrand.in"
                      className="w-full h-11 px-3.5 rounded-md border border-hairline bg-white text-sm text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-mono text-ink-muted mb-1.5 uppercase font-medium">
                      Source Username *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.username}
                      onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                      placeholder="cpanel_user"
                      className="w-full h-11 px-3.5 rounded-md border border-hairline bg-white text-sm text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-ink-muted mb-1.5 uppercase font-medium">
                      Source Password *
                    </label>
                    <input
                      type="password"
                      required
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      placeholder="••••••••••••"
                      className="w-full h-11 px-3.5 rounded-md border border-hairline bg-white text-sm text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono text-ink-muted mb-1.5 uppercase font-medium">
                    Additional Instructions (Optional)
                  </label>
                  <textarea
                    rows={3}
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    placeholder="Specific database names, email inboxes to preserve, or preferred migration window..."
                    className="w-full p-3.5 rounded-md border border-hairline bg-white text-sm text-ink focus:outline-none focus:border-crimson focus:ring-1 focus:ring-crimson resize-none"
                  />
                </div>

                {/* CONFIRMATION CHECKBOX: INBOUND TO NEURAHOST ONLY */}
                <label className="p-3 rounded-md bg-crimson-tint/20 border border-crimson/20 flex items-start gap-2.5 text-xs text-ink cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.confirmInboundOnly}
                    onChange={(e) =>
                      setFormData({ ...formData, confirmInboundOnly: e.target.checked })
                    }
                    className="mt-0.5 text-crimson rounded focus:ring-crimson shrink-0"
                  />
                  <span>
                    I confirm I am joining / hosted on <strong>NeuraHost</strong> and this migration is exclusively inbound <strong>from an external host onto NeuraHost</strong>.
                  </span>
                </label>

                <div className="p-3 rounded-md bg-neutral-surface border border-hairline flex items-center gap-2.5 text-xs text-ink-muted">
                  <ShieldCheck className="w-4 h-4 text-success shrink-0" />
                  <span>
                    Your source credentials are encrypted end-to-end and purged permanently once your NeuraHost transfer finishes.
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary w-full h-11 flex items-center justify-center gap-2"
                >
                  <Send className="w-4 h-4" />
                  <span>
                    {submitting
                      ? 'Logging Inbound Migration...'
                      : 'Submit Free Migration to NeuraHost'}
                  </span>
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      <Footer />
      <CartDrawer />
    </div>
  );
}
