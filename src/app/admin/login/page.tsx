'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  Eye,
  EyeOff,
  Layers,
  Lock,
  Mail,
  Server,
  ShieldCheck,
  Users2,
} from 'lucide-react';
import NeuraHostLogo from '@/components/NeuraHostLogo';
import { redirectTarget } from '@/lib/safe-redirect';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const [totpCode, setTotpCode] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password, portalType: 'admin', totpCode: totpCode || undefined }),
      });
      const data = await res.json();
      if (res.ok && data.success && data.user?.role === 'admin') {
        router.push(redirectTarget('/admin'));
      } else if (data.requiresTwoFactor && !needsCode) {
        setNeedsCode(true);
      } else {
        setErrorMsg(data.error || 'Access Denied: Invalid administrator credentials.');
      }
    } catch {
      setErrorMsg('Unable to reach authentication server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="portal-shell min-h-screen bg-[#F4F5F7] text-ink flex flex-col justify-between">
      {/* MINIMAL EXECUTIVE TOP BAR */}
      <header className="h-16 px-5 sm:px-8 bg-white border-b border-hairline flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 shrink-0">
          <Link href="/" className="flex items-center">
            <NeuraHostLogo height={24} />
          </Link>
          <span className="hidden sm:inline-block px-2.5 py-0.5 rounded-md bg-crimson-tint border border-crimson/20 text-[10px] font-bold text-crimson tracking-wider uppercase">
            Administration
          </span>
        </div>

        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink transition-colors whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Website</span>
        </Link>
      </header>

      {/* SPLIT AUTH CONTAINER */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-10">
        <div className="w-full max-w-5xl rounded-2xl overflow-hidden border border-hairline shadow-xl bg-white grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT OBSIDIAN COMMAND SHOWCASE PANEL */}
          <div className="hidden lg:flex lg:col-span-6 flex-col justify-between p-10 bg-[#111315] text-white relative overflow-hidden">
            {/* Crisp architectural dark grid */}
            <div
              className="absolute inset-0 opacity-20 pointer-events-none"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.06) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }}
            />

            <div className="relative z-10 space-y-6">
              <div className="flex items-center justify-between">
                <NeuraHostLogo variant="light" height={24} />
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[10px] font-semibold tracking-wider uppercase text-white/90">
                  <span>Authorized Staff Only</span>
                </span>
              </div>

              <div>
                <div className="text-[11px] font-semibold uppercase tracking-widest text-rose-400 mb-2">
                  Platform Operations Suite
                </div>
                <h2 className="font-display font-bold text-3xl text-white leading-[1.15] tracking-tight mb-3">
                  Infrastructure, Catalog, Billing &amp; Client CRM.
                </h2>
                <p className="text-sm text-white/65 leading-relaxed">
                  Centralized administrative workspace for managing compute fleet nodes, service pricing, renewals calendar, domains, GST invoices, and customer tickets.
                </p>
              </div>

              {/* Clean obsidian hardware visual */}
              <div className="relative aspect-[16/9] w-full rounded-xl overflow-hidden border border-white/10 bg-black/40">
                <Image
                  src="/images/services/dedicated-hero.jpg"
                  alt="NeuraHost Bare-Metal Server Architecture"
                  fill
                  className="object-cover object-center opacity-90"
                  sizes="500px"
                  priority
                />
              </div>
            </div>

            {/* 2x2 Control Surface Overview */}
            <div className="relative z-10 grid grid-cols-2 gap-3 pt-6 mt-6 border-t border-white/10 text-xs">
              <div className="p-3 rounded-lg bg-white/[0.04] border border-white/10">
                <div className="flex items-center gap-2 font-semibold text-white mb-0.5">
                  <Server className="w-3.5 h-3.5 text-rose-400" />
                  <span>Fleet &amp; Credentials</span>
                </div>
                <div className="text-[11px] text-white/55">Encrypted SSH &amp; node controls</div>
              </div>
              <div className="p-3 rounded-lg bg-white/[0.04] border border-white/10">
                <div className="flex items-center gap-2 font-semibold text-white mb-0.5">
                  <Layers className="w-3.5 h-3.5 text-rose-400" />
                  <span>Services &amp; Catalog</span>
                </div>
                <div className="text-[11px] text-white/55">Live INR pricing &amp; categories</div>
              </div>
              <div className="p-3 rounded-lg bg-white/[0.04] border border-white/10">
                <div className="flex items-center gap-2 font-semibold text-white mb-0.5">
                  <Calendar className="w-3.5 h-3.5 text-rose-400" />
                  <span>Expiry Calendar</span>
                </div>
                <div className="text-[11px] text-white/55">Renewals &amp; GST billing ops</div>
              </div>
              <div className="p-3 rounded-lg bg-white/[0.04] border border-white/10">
                <div className="flex items-center gap-2 font-semibold text-white mb-0.5">
                  <Users2 className="w-3.5 h-3.5 text-rose-400" />
                  <span>CRM &amp; Support</span>
                </div>
                <div className="text-[11px] text-white/55">Domains, tickets &amp; audit trail</div>
              </div>
            </div>
          </div>

          {/* RIGHT ELEVATED WHITE FORM PANEL */}
          <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center bg-white">
            <div className="max-w-sm w-full mx-auto">
              <div className="mb-8">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-crimson-tint border border-crimson/20 text-crimson text-[11px] font-semibold uppercase tracking-wider mb-4">
                  <ShieldCheck className="w-3.5 h-3.5 text-crimson" />
                  <span>Restricted Admin Access</span>
                </div>

                <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink tracking-tight">
                  Administrator Sign In
                </h1>
                <p className="text-sm text-ink-muted mt-1.5">
                  Authenticate with your authorized administrator credentials to access the console.
                </p>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="mb-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium leading-relaxed"
                >
                  {errorMsg}
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <label htmlFor="admin-email" className="block text-xs font-semibold text-ink mb-1.5">
                    Administrator Email
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.in"
                      className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-neutral-surface/70 border border-hairline text-sm text-ink placeholder:text-ink-subtle focus:bg-white focus:border-crimson focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-password" className="block text-xs font-semibold text-ink mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="admin-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter administrator password"
                      className="w-full h-11 pl-10 pr-11 rounded-lg bg-neutral-surface/70 border border-hairline text-sm text-ink placeholder:text-ink-subtle focus:bg-white focus:border-crimson focus:outline-none transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-ink-muted hover:text-ink transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {needsCode && (
                  <div>
                    <label htmlFor="admin-totp" className="block text-xs font-semibold text-ink mb-1.5">
                      Authenticator code
                    </label>
                    <input
                      id="admin-totp"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      autoFocus
                      required
                      maxLength={6}
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, ''))}
                      placeholder="6-digit code from your app"
                      className="w-full h-11 px-3.5 rounded-lg bg-neutral-surface/60 border border-hairline text-sm text-ink placeholder:text-ink-subtle focus:bg-white focus:border-crimson focus:outline-none transition-colors"
                    />
                  </div>
                )}
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary w-full h-11 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 shadow-xs transition-transform active:scale-[0.99] disabled:opacity-60"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>{isSubmitting ? 'Verifying Clearance...' : 'Sign In to Admin Console'}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      </main>

      {/* MINIMAL AUDIT FOOTER */}
      <footer className="h-12 px-6 bg-white border-t border-hairline flex items-center justify-between text-xs text-ink-muted">
        <span>NeuraHost Administration Portal</span>
        <span className="hidden sm:inline">Role-Based Access Control Enabled</span>
      </footer>
    </div>
  );
}
