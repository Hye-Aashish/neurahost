'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import NeuraHostLogo from '@/components/NeuraHostLogo';
import { useBranding } from '@/components/BrandingProvider';
import { redirectTarget } from '@/lib/safe-redirect';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  Lock,
  Mail,
  RefreshCw,
  UserCheck,
} from 'lucide-react';

export default function ClientLoginPage() {
  const router = useRouter();
  const brand = useBranding();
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
        body: JSON.stringify({ email: email.trim(), password, portalType: 'client', totpCode: totpCode || undefined }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        router.push(redirectTarget('/dashboard'));
      } else if (data.requiresTwoFactor && !needsCode) {
        setNeedsCode(true);
      } else {
        setErrorMsg(data.error || 'Invalid credentials. Please verify your email and password.');
      }
    } catch {
      setErrorMsg('Unable to reach authentication server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="portal-shell min-h-screen bg-[#F7F8FA] text-ink flex flex-col justify-between">
      <Navbar />

      <main className="flex-1 flex items-center justify-center py-10 sm:py-16 px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-5xl bg-white border border-hairline rounded-2xl shadow-card overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT BRAND & CLIENT CAPABILITIES PANEL */}
          <div className="hidden lg:flex lg:col-span-6 flex-col justify-between p-10 bg-[#F6F7F8] border-r border-hairline relative overflow-hidden">
            {/* Subtle architectural grid background */}
            <div
              className="absolute inset-0 opacity-[0.45] pointer-events-none"
              style={{
                backgroundImage:
                  'linear-gradient(to right, rgba(20,17,15,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(20,17,15,0.04) 1px, transparent 1px)',
                backgroundSize: '28px 28px',
              }}
            />

            <div className="relative z-10 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white border border-hairline text-[11px] font-semibold text-ink shadow-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>CLIENT ACCOUNT PORTAL</span>
              </div>

              <div>
                <h2 className="font-display font-bold text-3xl text-ink leading-[1.15] tracking-tight mb-3">
                  {brand.loginHeadline || 'Your hosting, invoices & credentials in one place.'}
                </h2>
                <p className="text-sm text-ink-muted leading-relaxed">
                  {brand.loginSubheadline ||
                    'Review purchased subscriptions, retrieve server login details, extend service terms, and download GST tax invoices.'}
                </p>
              </div>

              {/* Clean framed infrastructure preview */}
              <div className="relative aspect-[16/9] w-full rounded-xl overflow-hidden border border-hairline bg-white shadow-xs">
                <Image
                  src="/images/services/shared-hero.jpg"
                  alt="NeuraHost Cloud Infrastructure"
                  fill
                  className="object-cover object-center"
                  sizes="500px"
                  priority
                />
              </div>
            </div>

            {/* Compact verified portal capabilities */}
            <div className="relative z-10 grid grid-cols-1 gap-2.5 pt-6 mt-6 border-t border-hairline text-xs text-ink">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Authorized external server login credentials &amp; SSH details</span>
              </div>
              <div className="flex items-center gap-2.5">
                <RefreshCw className="w-4 h-4 text-crimson shrink-0" />
                <span>Flexible 1, 3, 6 &amp; 12-month renewals with wallet &amp; UPI/card</span>
              </div>
              <div className="flex items-center gap-2.5">
                <FileText className="w-4 h-4 text-ink-muted shrink-0" />
                <span>Instant B2B 18% GST invoice downloads &amp; priority support</span>
              </div>
            </div>
          </div>

          {/* RIGHT SIGN-IN FORM PANEL */}
          <div className="lg:col-span-6 p-7 sm:p-10 lg:p-12 flex flex-col justify-center bg-white">
            <div className="max-w-sm w-full mx-auto">
              <div className="mb-8">
                <div className="flex items-center justify-between gap-2 mb-5">
                  <NeuraHostLogo height={26} />
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-neutral-surface border border-hairline text-[11px] font-medium text-ink-muted">
                    <UserCheck className="w-3.5 h-3.5 text-crimson" />
                    <span>Client Portal</span>
                  </span>
                </div>

                <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink tracking-tight">
                  Welcome back
                </h1>
                <p className="text-sm text-ink-muted mt-1.5">
                  Sign in with your registered email and password to manage your account.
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
                  <label htmlFor="client-email" className="block text-xs font-semibold text-ink mb-1.5">
                    Work email address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="client-email"
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.in"
                      className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-neutral-surface/60 border border-hairline text-sm text-ink placeholder:text-ink-subtle focus:bg-white focus:border-crimson focus:outline-none transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="client-password" className="text-xs font-semibold text-ink">
                      Password
                    </label>
                    <Link
                      href="/contact"
                      className="text-xs font-medium text-crimson hover:underline"
                    >
                      Need help signing in?
                    </Link>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="client-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full h-11 pl-10 pr-11 rounded-lg bg-neutral-surface/60 border border-hairline text-sm text-ink placeholder:text-ink-subtle focus:bg-white focus:border-crimson focus:outline-none transition-colors"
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
                    <label htmlFor="client-totp" className="block text-xs font-semibold text-ink mb-1.5">
                      Authenticator code
                    </label>
                    <input
                      id="client-totp"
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
                  <span>{isSubmitting ? 'Signing In...' : 'Sign In to Client Portal'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="mt-6 pt-6 border-t border-hairline">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-ink-muted">New to NeuraHost?</span>
                  <Link
                    href="/register"
                    className="font-semibold text-crimson hover:underline inline-flex items-center gap-1"
                  >
                    <span>Create an account</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
