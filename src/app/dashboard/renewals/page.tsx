'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  RefreshCw,
  Calendar,
  CheckCircle2,
  Wallet,
  CreditCard,
  Clock,
  Server,
  X,
  AlertCircle,
} from 'lucide-react';
import type { ServiceNode } from '@/lib/db';
import { newPaymentKey, usePayment } from '@/components/usePayment';

const DURATION_OPTIONS = [
  { months: 1, label: '1 Month', badge: 'Standard' },
  { months: 3, label: '3 Months', badge: '5% OFF' },
  { months: 6, label: '6 Months', badge: '10% OFF' },
  { months: 12, label: '1 Year', badge: '15% OFF' },
];

export default function CustomerRenewalsPage() {
  const [services, setServices] = useState<ServiceNode[]>([]);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [renewingService, setRenewingService] = useState<ServiceNode | null>(null);
  const [months, setMonths] = useState<number>(1);
  const [paymentMethod, setPaymentMethod] = useState<'wallet' | 'upi' | 'card' | 'netbanking'>('wallet');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [paymentKey, setPaymentKey] = useState('');
  const { pay, paymentDialog } = usePayment();

  const fetchData = async () => {
    try {
      const [srvRes, walletRes] = await Promise.all([fetch('/api/services'), fetch('/api/wallet')]);
      const [srvData, walletData] = await Promise.all([srvRes.json(), walletRes.json()]);
      if (srvData.success) setServices(srvData.services || []);
      if (walletData.success) setWalletBalance(walletData.walletBalance ?? 0);
    } catch {
      console.error('Failed to load renewals');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const showNotice = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const calcSubtotal = (monthlyCost: number, m: number) => {
    if (m === 1) return monthlyCost;
    if (m === 3) return Math.round(monthlyCost * 3 * 0.95);
    if (m === 6) return Math.round(monthlyCost * 6 * 0.9);
    if (m === 12) return Math.round(monthlyCost * 12 * 0.85);
    return monthlyCost * m;
  };

  const handleOpenRenew = (srv: ServiceNode) => {
    setRenewingService(srv);
    setPaymentKey(newPaymentKey());
    setMonths(1);
    setPaymentMethod('wallet');
    setErrorMsg(null);
  };

  const handleSubmitRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewingService) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const data = await pay(`/api/services/${renewingService.id}/renew`, {
        months,
        paymentMethod,
        idempotencyKey: `${paymentKey}:${months}:${paymentMethod}`,
      });
      await fetchData();
      setRenewingService(null);
      showNotice(`Service ${renewingService.domain} renewed until ${data.renewalDate}!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Renewal could not be completed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAutoRenew = async (srv: ServiceNode, autoRenew: boolean) => {
    const res = await fetch(`/api/services/${srv.id}/renew`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ autoRenew }),
    }).catch(() => null);
    if (!res?.ok) return showNotice('Auto-renew could not be changed.');
    setServices((list) => list.map((s) => (s.id === srv.id ? { ...s, autoRenew } : s)));
    showNotice(
      autoRenew
        ? `${srv.domain} will be renewed for one month from your wallet a day before it expires.`
        : `Auto-renew is off for ${srv.domain}.`
    );
  };

  const daysUntilExpiry = (dateStr?: string) => {
    if (!dateStr) return 0;
    const diff = new Date(dateStr).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {paymentDialog}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-ink text-white font-mono text-xs px-4 py-3 rounded-xl shadow-lg border border-hairline flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />
            <span>SUBSCRIPTION RENEWALS</span>
          </div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight">
            Service Renewals
          </h1>
          <p className="font-body text-xs text-ink-muted mt-0.5">
            Extend active hosting plans before expiry using your prepaid Wallet or online payment methods.
          </p>
        </div>

        <div className="flex items-center gap-3 font-mono text-xs">
          <div className="px-3 py-2 rounded-lg bg-white border border-hairline flex items-center gap-2">
            <Wallet className="w-4 h-4 text-emerald-600" />
            <span>Wallet: <strong className="text-emerald-700">₹{walletBalance.toLocaleString('en-IN')}</strong></span>
          </div>
          <button
            type="button"
            onClick={fetchData}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card-clean p-8 bg-white border border-hairline rounded-2xl text-center font-mono text-xs text-ink-muted">
          Loading eligible services...
        </div>
      ) : services.length === 0 ? (
        <div className="card-clean p-10 bg-white border border-hairline rounded-2xl text-center space-y-3">
          <Server className="w-8 h-8 text-ink-muted mx-auto" />
          <div className="font-display font-bold text-ink">No services eligible for renewal</div>
          <Link href="/dashboard/purchase" className="btn-primary text-xs py-2 px-4 inline-flex">
            Purchase a Hosting Service
          </Link>
        </div>
      ) : (
        <div className="card-clean bg-white border border-hairline rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left font-body text-xs">
              <thead>
                <tr className="bg-neutral-surface border-b border-hairline font-mono uppercase text-[11px] text-ink-muted">
                  <th className="py-3.5 px-5">Service &amp; Domain</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5">Expiry Date</th>
                  <th className="py-3.5 px-5">Monthly Rate</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline font-mono">
                {services.map((srv) => {
                  const days = daysUntilExpiry(srv.renewalDate);
                  return (
                    <tr key={srv.id} className="hover:bg-neutral-surface/50">
                      <td className="py-4 px-5">
                        <div className="font-display font-bold text-sm text-ink">{srv.planName}</div>
                        <div className="text-[11px] text-ink-muted">{srv.domain}</div>
                      </td>
                      <td className="py-4 px-5">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                            srv.status === 'running'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : srv.status === 'suspended'
                              ? 'bg-orange-50 text-orange-800 border-orange-300'
                              : srv.status === 'cancelled' || srv.status === 'stopped'
                              ? 'bg-rose-50 text-rose-800 border-rose-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {srv.status}
                        </span>
                      </td>
                      <td className="py-4 px-5">
                        <div className="flex items-center gap-1.5 text-ink font-semibold">
                          <Calendar className="w-3.5 h-3.5 text-crimson" />
                          <span>{srv.renewalDate}</span>
                        </div>
                        <span
                          className={`text-[10px] ${
                            days <= 15 ? 'text-amber-700 font-bold' : 'text-ink-muted'
                          }`}
                        >
                          {days > 0 ? `${days} days remaining` : 'Due for renewal'}
                        </span>
                      </td>
                      <td className="py-4 px-5 font-bold text-ink">
                        ₹{(srv.monthlyCost || 0).toLocaleString('en-IN')}/mo
                        {srv.status !== 'cancelled' && srv.monthlyCost > 0 && (
                          <label className="mt-1 flex items-center gap-1.5 text-[11px] font-normal text-ink-muted cursor-pointer">
                            <input type="checkbox" checked={Boolean(srv.autoRenew)} onChange={(e) => handleAutoRenew(srv, e.target.checked)} />
                            Auto-renew from wallet
                          </label>
                        )}
                      </td>
                      <td className="py-4 px-5 text-right">
                        {srv.status === 'cancelled' ? (
                          <span className="text-[11px] font-mono text-rose-700 font-semibold">
                            Cancelled
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleOpenRenew(srv)}
                            className="btn-primary text-xs py-1.5 px-3.5 inline-flex items-center gap-1.5"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>{srv.status === 'suspended' ? 'Renew & Reactivate' : 'Renew Now'}</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RENEWAL MODAL */}
      {renewingService && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitRenewal}
            className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl max-w-lg w-full space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-hairline">
              <div>
                <span className="text-[11px] font-mono font-bold text-crimson uppercase">
                  SERVICE RENEWAL
                </span>
                <h3 className="font-display font-bold text-lg text-ink">
                  {renewingService.planName} ({renewingService.domain})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setRenewingService(null)}
                className="p-1.5 rounded-lg bg-neutral-surface border border-hairline text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-mono text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-2 font-mono text-xs">
              <div className="font-semibold text-ink">Select Extension Period:</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {DURATION_OPTIONS.map((opt) => {
                  const sub = calcSubtotal(renewingService.monthlyCost || 0, opt.months);
                  const selected = months === opt.months;
                  return (
                    <button
                      key={opt.months}
                      type="button"
                      onClick={() => setMonths(opt.months)}
                      className={`p-3 rounded-xl border text-center transition-all ${
                        selected
                          ? 'border-crimson bg-crimson-tint/40 text-crimson'
                          : 'border-hairline bg-white hover:border-crimson/50'
                      }`}
                    >
                      <div className="font-bold text-xs">{opt.label}</div>
                      <div className="text-[11px] text-ink font-semibold mt-0.5">
                        ₹{sub.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-emerald-700 font-bold">{opt.badge}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 font-mono text-xs">
              <div className="font-semibold text-ink">Payment Method:</div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('wallet')}
                  className={`p-2.5 rounded-lg border flex items-center justify-center gap-1.5 font-semibold ${
                    paymentMethod === 'wallet'
                      ? 'border-crimson bg-crimson-tint/40 text-crimson'
                      : 'border-hairline text-ink-muted'
                  }`}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Wallet (₹{walletBalance.toLocaleString('en-IN')})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod('upi')}
                  className={`p-2.5 rounded-lg border flex items-center justify-center gap-1.5 font-semibold ${
                    paymentMethod === 'upi'
                      ? 'border-crimson bg-crimson-tint/40 text-crimson'
                      : 'border-hairline text-ink-muted'
                  }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>UPI / Online Gateway</span>
                </button>
              </div>
            </div>

            {(() => {
              const subtotal = calcSubtotal(renewingService.monthlyCost || 0, months);
              const gst18 = Math.round(subtotal * 0.18);
              const grandTotal = subtotal + gst18;
              return (
                <div className="p-4 rounded-xl bg-neutral-surface border border-hairline font-mono text-xs space-y-1.5">
                  <div className="flex justify-between text-ink-muted">
                    <span>Renewal Subtotal ({months} mo):</span>
                    <span className="text-ink font-semibold">₹{subtotal.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <span>GST (18%):</span>
                    <span className="text-ink font-semibold">₹{gst18.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between font-bold text-sm text-crimson border-t border-hairline pt-2">
                    <span>Total Payable:</span>
                    <span>₹{grandTotal.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              );
            })()}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRenewingService(null)}
                className="btn-secondary text-xs py-2 px-4"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="btn-primary text-xs py-2 px-5 flex items-center gap-1.5"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{submitting ? 'Processing...' : 'Confirm & Renew'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

