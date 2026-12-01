'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Server,
  KeyRound,
  RefreshCw,
  Copy,
  Check,
  Eye,
  EyeOff,
  X,
  CheckCircle2,
  Calendar,
  Wallet,
  CreditCard,
  AlertCircle,
  Plus,
  Info,
} from 'lucide-react';
import { ServiceNode } from '@/lib/db';

interface ServiceCredentials {
  serviceId: string;
  domain: string;
  planName: string;
  ip: string;
  username: string;
  password: string;
  sshPort: number;
  instructions: string;
  available: boolean;
}

const DURATION_OPTIONS = [
  { months: 1, label: '1 Month', badge: 'Standard' },
  { months: 3, label: '3 Months', badge: '5% OFF' },
  { months: 6, label: '6 Months', badge: '10% OFF' },
  { months: 12, label: '1 Year', badge: '15% OFF' },
];

export default function CustomerServicesPage() {
  const [services, setServices] = useState<ServiceNode[]>([]);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Credentials modal state (loaded strictly from /api/services/[id]/credentials)
  const [selectedService, setSelectedService] = useState<ServiceNode | null>(null);
  const [credentials, setCredentials] = useState<ServiceCredentials | null>(null);
  const [credsLoading, setCredsLoading] = useState(false);
  const [credsError, setCredsError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  // Renewal modal state
  const [renewingService, setRenewingService] = useState<ServiceNode | null>(null);
  const [renewalMonths, setRenewalMonths] = useState<number>(1);
  const [renewalMethod, setRenewalMethod] = useState<'wallet' | 'upi' | 'card' | 'netbanking'>('wallet');
  const [isRenewing, setIsRenewing] = useState(false);
  const [renewalError, setRenewalError] = useState<string | null>(null);

  const fetchServices = async () => {
    try {
      const [srvRes, walletRes] = await Promise.all([fetch('/api/services'), fetch('/api/wallet')]);
      const [srvData, walletData] = await Promise.all([srvRes.json(), walletRes.json()]);
      if (srvData.success) setServices(srvData.services || []);
      if (walletData.success) setWalletBalance(walletData.walletBalance ?? 0);
    } catch {
      console.error('Failed to load services');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, []);

  const showNotice = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const handleCopy = (text: string, key: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    showNotice(`${label} copied to clipboard!`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleOpenCredentials = async (srv: ServiceNode) => {
    setSelectedService(srv);
    setCredentials(null);
    setCredsError(null);
    setShowPassword(false);
    setCredsLoading(true);

    try {
      const res = await fetch(`/api/services/${srv.id}/credentials`);
      const data = await res.json();
      if (res.ok && data.success) {
        setCredentials(data.credentials);
      } else {
        setCredsError(data.error || 'Unable to retrieve login credentials.');
      }
    } catch {
      setCredsError('Network error retrieving credentials.');
    } finally {
      setCredsLoading(false);
    }
  };

  const calculateRenewalSubtotal = (monthlyCost: number, months: number) => {
    if (months === 1) return monthlyCost;
    if (months === 3) return Math.round(monthlyCost * 3 * 0.95);
    if (months === 6) return Math.round(monthlyCost * 6 * 0.9);
    if (months === 12) return Math.round(monthlyCost * 12 * 0.85);
    return monthlyCost * months;
  };

  const handleOpenRenewModal = (srv: ServiceNode, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setRenewingService(srv);
    setRenewalMonths(1);
    setRenewalMethod('wallet');
    setRenewalError(null);
  };

  const handleExecuteRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewingService) return;
    setIsRenewing(true);
    setRenewalError(null);

    try {
      const idempotencyKey = `srv_renew_${renewingService.id}_${renewalMonths}_${Date.now()}`;
      const res = await fetch(`/api/services/${renewingService.id}/renew`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          months: renewalMonths,
          paymentMethod: renewalMethod,
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        if (typeof data.newWalletBalance === 'number') {
          setWalletBalance(data.newWalletBalance);
        }
        await fetchServices();
        setRenewingService(null);
        showNotice(`Service ${renewingService.domain} renewed until ${data.renewalDate}!`);
      } else {
        setRenewalError(data.error || 'Failed to renew service.');
      }
    } catch {
      setRenewalError('Network error processing renewal.');
    } finally {
      setIsRenewing(false);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl">
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-ink text-white font-mono text-xs px-4 py-3 rounded-xl shadow-lg border border-hairline flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5" />
            <span>PURCHASED SERVICES</span>
          </div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight">
            Services / My Services
          </h1>
          <p className="font-body text-xs text-ink-muted mt-0.5">
            View your purchased hosting plans, renew active subscriptions, or access external server login credentials.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchServices}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <Link href="/dashboard/purchase" className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-sm">
            <Plus className="w-3.5 h-3.5" />
            <span>Purchase New Service</span>
          </Link>
        </div>
      </div>

      {/* SERVICES LIST */}
      {loading ? (
        <div className="card-clean p-8 bg-white border border-hairline rounded-2xl text-center font-mono text-xs text-ink-muted">
          Loading your services...
        </div>
      ) : services.length === 0 ? (
        <div className="card-clean p-10 bg-white border border-hairline rounded-2xl text-center space-y-3">
          <Server className="w-8 h-8 text-crimson mx-auto" />
          <h3 className="font-display font-bold text-lg text-ink">No Purchased Services Yet</h3>
          <p className="font-body text-xs text-ink-muted max-w-md mx-auto">
            Browse our hosting plans and complete checkout to provision your first service.
          </p>
          <Link href="/dashboard/purchase" className="btn-primary text-xs py-2 px-4 inline-flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" />
            <span>Order / Purchase Service</span>
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {services.map((srv) => {
            const isSuspended = srv.status === 'suspended';
            const isCancelled = srv.status === 'cancelled';
            const isLocked = isSuspended || isCancelled;
            return (
              <div
                key={srv.id}
                onClick={() => {
                  if (!isLocked) handleOpenCredentials(srv);
                }}
                className={`card-clean p-6 bg-white border rounded-2xl space-y-4 transition-all shadow-xs ${isSuspended
                  ? 'border-orange-300 bg-orange-50/15'
                  : isCancelled
                    ? 'border-rose-200 bg-neutral-surface/40'
                    : 'border-hairline hover:border-crimson/60 cursor-pointer'
                  }`}
              >
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-hairline">
                  <div>
                    <span className="text-[10px] font-mono font-bold uppercase text-crimson bg-crimson-tint px-2 py-0.5 rounded">
                      {srv.node || 'Mumbai BOM-1'}
                    </span>
                    <h2 className="font-display font-bold text-lg text-ink mt-1.5">{srv.planName}</h2>
                    <div className="font-mono text-xs text-ink-muted">{srv.domain}</div>
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold uppercase ${srv.status === 'running'
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : srv.status === 'suspended'
                        ? 'bg-orange-50 text-orange-800 border border-orange-300'
                        : srv.status === 'cancelled' || srv.status === 'stopped'
                          ? 'bg-rose-50 text-rose-800 border border-rose-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                  >
                    {srv.status}
                  </span>
                </div>

                {isSuspended && (
                  <div className="p-3 rounded-xl bg-orange-50 border border-orange-200 text-orange-900 text-xs font-mono">
                    <strong className="block">Service Suspended</strong>
                    <span className="text-[11px] text-orange-800">
                      {(srv.suspensionReason || 'Access paused by administrator').replace(/\.$/, '')}. Renew now to automatically restore access.
                    </span>
                  </div>
                )}

                {isCancelled && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-mono">
                    <strong className="block">Service Cancelled</strong>
                    <span className="text-[11px] text-rose-800">
                      {(srv.cancellationReason || 'This subscription has been cancelled').replace(/\.$/, '')}. Contact support if you need recovery.
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-3 gap-3 p-3.5 rounded-xl bg-neutral-surface border border-hairline font-mono text-xs">
                  <div>
                    <span className="text-[10px] text-ink-muted uppercase block">Server IP</span>
                    <strong className="text-ink">{srv.ip}</strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-ink-muted uppercase block">Renewal Date</span>
                    <strong className="text-ink flex items-center gap-1">
                      <Calendar className="w-3 h-3 text-crimson" />
                      <span>{srv.renewalDate}</span>
                    </strong>
                  </div>
                  <div>
                    <span className="text-[10px] text-ink-muted uppercase block">Rate</span>
                    <strong className="text-crimson">₹{(srv.monthlyCost || 399).toLocaleString('en-IN')}/mo</strong>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (!isLocked) handleOpenCredentials(srv);
                    }}
                    className="btn-secondary text-xs py-2 px-3.5 flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <KeyRound className="w-3.5 h-3.5 text-crimson" />
                    <span>{isLocked ? 'Credentials Locked' : 'View Login Credentials'}</span>
                  </button>

                  {!isCancelled ? (
                    <button
                      type="button"
                      onClick={(e) => handleOpenRenewModal(srv, e)}
                      className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{isSuspended ? 'Renew & Reactivate' : 'Renew Service'}</span>
                    </button>
                  ) : (
                    <span className="text-[11px] font-mono text-rose-700 font-semibold px-2">
                      Subscription Ended
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* SERVER LOGIN CREDENTIALS MODAL */}
      {selectedService && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl max-w-lg w-full space-y-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-hairline">
              <div>
                <span className="text-[11px] font-mono font-bold text-crimson uppercase">
                  EXTERNAL SERVER LOGIN CREDENTIALS
                </span>
                <h3 className="font-display font-bold text-xl text-ink">
                  {selectedService.planName}
                </h3>
                <p className="font-mono text-xs text-ink-muted">{selectedService.domain}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="p-1.5 rounded-lg bg-neutral-surface border border-hairline text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {credsLoading ? (
              <div className="py-8 text-center font-mono text-xs text-ink-muted">
                Retrieving encrypted server login details...
              </div>
            ) : credsError ? (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-mono text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{credsError}</span>
              </div>
            ) : !credentials || !credentials.available ? (
              <div className="p-5 rounded-xl bg-neutral-surface border border-hairline space-y-2 text-center">
                <Info className="w-6 h-6 text-amber-600 mx-auto" />
                <div className="font-display font-bold text-sm text-ink">
                  Server Login Credentials Unavailable
                </div>
                <p className="font-body text-xs text-ink-muted leading-relaxed">
                  Server login credentials have not been provisioned for this service yet. Please open a Support Ticket if you need direct server credentials assigned.
                </p>
              </div>
            ) : (
              <div className="space-y-3 font-mono text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-neutral-surface border border-hairline flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-ink-muted uppercase block">Server IP Address</span>
                      <strong className="text-ink">{credentials.ip}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(credentials.ip, 'ip', 'Server IP')}
                      className="p-1.5 rounded hover:bg-white text-ink-muted hover:text-crimson"
                      aria-label="Copy IP Address"
                    >
                      {copiedKey === 'ip' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-surface border border-hairline">
                    <span className="text-[10px] text-ink-muted uppercase block">SSH Port</span>
                    <strong className="text-ink">{credentials.sshPort || 22}</strong>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-surface border border-hairline flex items-center justify-between">
                    <div>
                      <span className="text-[10px] text-ink-muted uppercase block">Login Username</span>
                      <strong className="text-ink">{credentials.username}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy(credentials.username, 'user', 'Username')}
                      className="p-1.5 rounded hover:bg-white text-ink-muted hover:text-crimson"
                      aria-label="Copy Username"
                    >
                      {copiedKey === 'user' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <div className="p-3 rounded-xl bg-neutral-surface border border-hairline flex items-center justify-between">
                    <div className="min-w-0 pr-2">
                      <span className="text-[10px] text-ink-muted uppercase block">Login Password</span>
                      <strong className="text-ink truncate block">
                        {showPassword ? credentials.password : '••••••••••••'}
                      </strong>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="p-1.5 rounded hover:bg-white text-ink-muted hover:text-crimson"
                        aria-label="Toggle Password"
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(credentials.password, 'pass', 'Login Password')}
                        className="p-1.5 rounded hover:bg-white text-ink-muted hover:text-crimson"
                        aria-label="Copy Password"
                      >
                        {copiedKey === 'pass' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {credentials.instructions && (
                  <div className="p-3.5 rounded-xl bg-neutral-surface border border-hairline space-y-1.5">
                    <span className="text-[10px] text-ink-muted uppercase font-bold block">Login Instructions</span>
                    <p className="font-body text-xs text-ink leading-relaxed">{credentials.instructions}</p>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-hairline">
              <button
                type="button"
                onClick={() => setSelectedService(null)}
                className="btn-secondary text-xs py-2 px-4"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = selectedService;
                  setSelectedService(null);
                  handleOpenRenewModal(target);
                }}
                className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Renew Service</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* RENEWAL MODAL */}
      {renewingService && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleExecuteRenewal}
            className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl max-w-lg w-full space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-hairline">
              <div>
                <span className="text-[11px] font-mono font-bold text-crimson uppercase">RENEW SERVICE</span>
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

            {renewalError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-mono text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{renewalError}</span>
              </div>
            )}

            <div className="space-y-2 font-mono text-xs">
              <span className="font-semibold text-ink block">Select Extension Period:</span>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {DURATION_OPTIONS.map((opt) => {
                  const cost = calculateRenewalSubtotal(renewingService.monthlyCost || 399, opt.months);
                  return (
                    <button
                      key={opt.months}
                      type="button"
                      onClick={() => setRenewalMonths(opt.months)}
                      className={`p-3 rounded-xl border text-center transition-all ${renewalMonths === opt.months
                        ? 'border-crimson bg-crimson-tint/40 text-crimson'
                        : 'border-hairline bg-white hover:border-crimson/40'
                        }`}
                    >
                      <div className="font-bold">{opt.label}</div>
                      <div className="text-ink mt-0.5">₹{cost.toLocaleString('en-IN')}</div>
                      <div className="text-[10px] text-emerald-700 font-bold">{opt.badge}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 font-mono text-xs">
              <span className="font-semibold text-ink block">Payment Method:</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setRenewalMethod('wallet')}
                  className={`p-2.5 rounded-lg border flex items-center justify-center gap-1.5 font-semibold ${renewalMethod === 'wallet'
                    ? 'border-crimson bg-crimson-tint/40 text-crimson'
                    : 'border-hairline text-ink-muted'
                    }`}
                >
                  <Wallet className="w-3.5 h-3.5" />
                  <span>Wallet (₹{walletBalance.toLocaleString('en-IN')})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setRenewalMethod('upi')}
                  className={`p-2.5 rounded-lg border flex items-center justify-center gap-1.5 font-semibold ${renewalMethod === 'upi'
                    ? 'border-crimson bg-crimson-tint/40 text-crimson'
                    : 'border-hairline text-ink-muted'
                    }`}
                >
                  <CreditCard className="w-3.5 h-3.5" />
                  <span>Online Gateway</span>
                </button>
              </div>
            </div>

            {(() => {
              const subtotal = calculateRenewalSubtotal(renewingService.monthlyCost || 399, renewalMonths);
              const gst18 = Math.round(subtotal * 0.18);
              const grandTotal = subtotal + gst18;
              return (
                <div className="p-4 rounded-xl bg-neutral-surface border border-hairline font-mono text-xs space-y-1.5">
                  <div className="flex justify-between text-ink-muted">
                    <span>Subtotal ({renewalMonths} mo):</span>
                    <span className="text-ink font-semibold">₹{subtotal.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-ink-muted">
                    <span>18% GST:</span>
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
                disabled={isRenewing}
                className="btn-primary text-xs py-2 px-5 flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>{isRenewing ? 'Renewing...' : 'Complete Renewal'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
