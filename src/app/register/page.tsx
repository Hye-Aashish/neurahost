'use client';

import React, { useState } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import NeuraHostLogo from '@/components/NeuraHostLogo';

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', email: '', company: '', gstin: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        router.push('/dashboard');
      } else {
        setErrorMsg(data.error || 'Failed to create account. Please try again.');
      }
    } catch {
      setErrorMsg('Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="portal-shell min-h-screen bg-white text-ink flex flex-col justify-between">
      <div>
        <Navbar />

        <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface flex items-center justify-center">
          <div className="w-full max-w-md card-clean p-8 sm:p-10 bg-white border border-hairline rounded-xl shadow-card">
            <div className="text-center mb-8">
              <NeuraHostLogo height={28} className="justify-center mb-5" />
              <h1 className="font-display font-bold text-2xl text-ink tracking-tight">
                Create client account
              </h1>
              <p className="font-body text-xs text-ink-muted mt-1.5">
                Join high-growth Indian engineering teams hosting on NeuraHost.
              </p>
            </div>

            {errorMsg && (
              <div className="mb-4 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-mono">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleRegister} className="space-y-4 font-body text-xs">
              <div>
                <label className="block text-ink font-medium mb-1.5 font-mono">Full name *</label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Your full name"
                  className="w-full h-11 px-3.5 rounded-md bg-white border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none transition-colors"
                />
              </div>

              <div>
                <label className="block text-ink font-medium mb-1.5 font-mono">Work email address *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="name@company.in"
                  className="w-full h-11 px-3.5 rounded-md bg-white border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none transition-colors"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-ink font-medium mb-1.5 font-mono">Company name</label>
                  <input
                    type="text"
                    value={form.company}
                    onChange={(e) => setForm({ ...form, company: e.target.value })}
                    placeholder="Acme Pvt Ltd"
                    className="w-full h-11 px-3.5 rounded-md bg-white border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-ink font-medium mb-1.5 font-mono">GSTIN (Optional)</label>
                  <input
                    type="text"
                    value={form.gstin}
                    onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })}
                    placeholder="27AABCU9603R1ZM"
                    className="w-full h-11 px-3.5 rounded-md bg-white border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-ink font-medium mb-1.5 font-mono">Password *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="At least 8 characters"
                  className="w-full h-11 px-3.5 rounded-md bg-white border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full h-11 rounded-md text-sm font-semibold flex items-center justify-center gap-2 mt-4"
              >
                <span>{loading ? 'Creating account...' : 'Create account & continue'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="mt-8 pt-6 border-t border-hairline text-center text-xs font-mono">
              <span className="text-ink-muted">Already registered? </span>
              <Link href="/login" className="font-semibold text-crimson hover:underline">
                Sign in to your account
              </Link>
            </div>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
