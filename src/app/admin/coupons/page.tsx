'use client';

import React, { useState, useEffect } from 'react';
import {
  TicketPercent,
  Plus,
  Search,
  CheckCircle2,
  X,
  Trash2,
  RefreshCw,
  Clock,
  Sparkles,
  TrendingUp,
  Percent,
  IndianRupee,
  ShieldCheck,
  AlertCircle,
  Copy,
  Check,
} from 'lucide-react';
import { Coupon } from '@/lib/db';

export default function AdminCouponsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Form State
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<Coupon['discountType']>('percentage');
  const [discountValue, setDiscountValue] = useState<number>(20);
  const [minOrderValue, setMinOrderValue] = useState<number>(300);
  const [maxUsageLimit, setMaxUsageLimit] = useState<number>(250);
  const [expiryDate, setExpiryDate] = useState('2027-12-31');
  const [isActive, setIsActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const fetchCoupons = async () => {
    try {
      const res = await fetch('/api/coupons');
      const data = await res.json();
      if (data.success) {
        setCoupons(data.coupons);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCoupons();
  }, []);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(text);
    triggerToast(`Copied "${text}" to clipboard!`);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const handleToggleActive = async (coupon: Coupon) => {
    try {
      const res = await fetch('/api/coupons', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: coupon.id, isActive: !coupon.isActive }),
      });
      if (res.ok) {
        triggerToast(`Coupon ${coupon.code} ${!coupon.isActive ? 'activated' : 'disabled'}.`);
        fetchCoupons();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string, cCode: string) => {
    if (!confirm(`Are you sure you want to permanently delete coupon "${cCode}"?`)) return;
    try {
      const res = await fetch(`/api/coupons?id=${id}`, { method: 'DELETE' });
      if (res.ok) {
        triggerToast(`Coupon ${cCode} removed from database.`);
        fetchCoupons();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || !discountValue) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          discountType,
          discountValue: Number(discountValue),
          minOrderValueINR: Number(minOrderValue) || 0,
          maxUsageLimit: Number(maxUsageLimit) || 500,
          expiryDate,
          isActive,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        triggerToast(`Coupon "${data.coupon.code}" created and published!`);
        setShowAddModal(false);
        setCode('');
        setDiscountValue(20);
        setMinOrderValue(300);
        fetchCoupons();
      } else {
        alert(data.error || 'Failed to create coupon');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredCoupons = coupons.filter((c) => {
    const matchesSearch = c.code.toLowerCase().includes(search.toLowerCase());
    const matchesStatus =
      filterStatus === 'all' ||
      (filterStatus === 'active' && c.isActive) ||
      (filterStatus === 'inactive' && !c.isActive);
    return matchesSearch && matchesStatus;
  });

  const totalUsages = coupons.reduce((acc, c) => acc + (c.timesUsed || 0), 0);
  const activeCount = coupons.filter((c) => c.isActive).length;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* TOAST ALERT */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-xl bg-ink text-white shadow-2xl border border-white/10 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-mono font-medium">{toastMsg}</span>
        </div>
      )}

      {/* HEADER & ACTION BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <TicketPercent className="w-3.5 h-3.5" />
            <span>DISCOUNTS &amp; PROMOTIONS ENGINE</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink tracking-tight">
            Coupon &amp; Voucher Codes Manager
          </h1>
          <p className="font-body text-xs sm:text-sm text-ink-muted mt-0.5">
            Create, track, and manage checkout promo codes and percentage discounts.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            onClick={fetchCoupons}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
            title="Refresh coupons from database"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>+ Create Coupon Code</span>
          </button>
        </div>
      </div>

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
        <div className="card-clean p-4 bg-white border border-hairline rounded-xl">
          <div className="flex items-center justify-between text-ink-muted text-xs mb-1">
            <span>TOTAL PROMOS</span>
            <TicketPercent className="w-4 h-4 text-ink-muted" />
          </div>
          <div className="font-display font-bold text-2xl text-ink">{coupons.length}</div>
          <span className="text-[10px] text-ink-muted">Configured Promos</span>
        </div>

        <div className="card-clean p-4 bg-white border border-emerald-200 rounded-xl bg-emerald-50/20">
          <div className="flex items-center justify-between text-emerald-700 text-xs mb-1">
            <span className="font-bold">ACTIVE CODES</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-display font-bold text-2xl text-emerald-700">{activeCount}</div>
          <span className="text-[10px] text-emerald-700/80 font-bold">Ready for Checkout</span>
        </div>

        <div className="card-clean p-4 bg-white border border-hairline rounded-xl">
          <div className="flex items-center justify-between text-crimson text-xs mb-1">
            <span className="font-bold">TOTAL REDEMPTIONS</span>
            <TrendingUp className="w-4 h-4 text-crimson" />
          </div>
          <div className="font-display font-bold text-2xl text-crimson">{totalUsages}</div>
          <span className="text-[10px] text-crimson/80">Orders with Discount</span>
        </div>

        <div className="card-clean p-4 bg-white border border-hairline rounded-xl">
          <div className="flex items-center justify-between text-ink-muted text-xs mb-1">
            <span>MAX DISCOUNT</span>
            <Sparkles className="w-4 h-4 text-amber-500" />
          </div>
          <div className="font-display font-bold text-2xl text-ink">50% OFF</div>
          <span className="text-[10px] text-ink-muted">DIWALI50 Festive</span>
        </div>
      </div>

      {/* SEARCH & FILTERS BAR */}
      <div className="card-clean p-3.5 bg-white border border-hairline rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search promo code..."
            className="w-full h-9 pl-9 pr-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {['all', 'active', 'inactive'].map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 rounded-md font-mono text-xs capitalize transition-colors ${
                filterStatus === st
                  ? 'bg-crimson text-white font-bold shadow-xs'
                  : 'bg-neutral-surface text-ink-muted hover:text-ink border border-hairline'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* COUPONS GRID */}
      {loading ? (
        <div className="p-12 text-center font-mono text-xs text-ink-muted card-clean bg-white rounded-xl border border-hairline">
          <RefreshCw className="w-5 h-5 animate-spin text-crimson mx-auto mb-2" />
          Loading coupon codes...
        </div>
      ) : filteredCoupons.length === 0 ? (
        <div className="p-12 text-center font-mono text-xs text-ink-muted card-clean bg-white rounded-xl border border-hairline">
          No coupons found matching your search.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCoupons.map((cpn) => {
            const isPercent = cpn.discountType === 'percentage';
            const usagePercent = Math.min(
              100,
              Math.round(((cpn.timesUsed || 0) / (cpn.maxUsageLimit || 100)) * 100)
            );

            return (
              <div
                key={cpn.id}
                className={`card-clean p-5 rounded-2xl border transition-all shadow-xs space-y-4 ${
                  cpn.isActive
                    ? 'bg-white border-hairline hover:border-crimson/40 hover:shadow-card'
                    : 'bg-neutral-surface/40 border-hairline opacity-75'
                }`}
              >
                {/* TOP BAR: BADGE & TOGGLE */}
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${
                      cpn.isActive
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-neutral-200 text-neutral-600'
                    }`}
                  >
                    ● {cpn.isActive ? 'Active' : 'Disabled'}
                  </span>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => handleToggleActive(cpn)}
                      className={`text-[11px] font-mono px-2 py-0.5 rounded border transition-colors ${
                        cpn.isActive
                          ? 'border-hairline text-ink-muted hover:bg-neutral-surface'
                          : 'border-emerald-300 text-emerald-700 bg-emerald-50 font-bold'
                      }`}
                    >
                      {cpn.isActive ? 'Disable' : 'Enable'}
                    </button>
                    <button
                      onClick={() => handleDelete(cpn.id, cpn.code)}
                      className="p-1 rounded text-ink-muted hover:text-rose-600 hover:bg-rose-50"
                      title="Delete Coupon"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* COUPON CODE TICKET PILL */}
                <div className="p-3.5 rounded-xl bg-neutral-surface border border-hairline flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <TicketPercent className="w-5 h-5 text-crimson" />
                    <span className="font-mono font-bold text-lg text-ink tracking-wider">
                      {cpn.code}
                    </span>
                  </div>
                  <button
                    onClick={() => copyToClipboard(cpn.code)}
                    className="p-1.5 rounded-md hover:bg-white text-ink-muted hover:text-crimson border border-transparent hover:border-hairline transition-all"
                    title="Copy code"
                  >
                    {copiedCode === cpn.code ? (
                      <Check className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Copy className="w-4 h-4" />
                    )}
                  </button>
                </div>

                {/* DISCOUNT VALUE HIGHLIGHT */}
                <div className="flex items-baseline justify-between font-mono text-xs pt-1">
                  <span className="text-ink-muted">Discount Benefit:</span>
                  <strong className="text-base font-bold text-crimson">
                    {isPercent ? `${cpn.discountValue}% OFF` : `₹${cpn.discountValue.toLocaleString('en-IN')} FLAT OFF`}
                  </strong>
                </div>

                {/* SPECS LIST */}
                <div className="space-y-1.5 text-xs font-mono text-ink-muted pt-2 border-t border-hairline">
                  <div className="flex justify-between">
                    <span>Min Order Value:</span>
                    <strong className="text-ink">
                      {cpn.minOrderValueINR ? `₹${cpn.minOrderValueINR.toLocaleString('en-IN')}` : 'No Minimum'}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Valid Until:</span>
                    <strong className="text-ink">{cpn.expiryDate || 'No Expiry'}</strong>
                  </div>
                </div>

                {/* USAGE PROGRESS BAR */}
                <div className="pt-2 border-t border-hairline space-y-1 font-mono text-[11px]">
                  <div className="flex justify-between text-ink-muted">
                    <span>Redemptions:</span>
                    <span className="text-ink font-bold">
                      {cpn.timesUsed || 0} / {cpn.maxUsageLimit || '∞'} ({usagePercent}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-neutral-surface rounded-full overflow-hidden border border-hairline">
                    <div
                      className={`h-full rounded-full transition-all ${
                        usagePercent > 80 ? 'bg-amber-500' : 'bg-crimson'
                      }`}
                      style={{ width: `${usagePercent}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CREATE COUPON MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs animate-in fade-in">
          <div className="card-clean bg-white border border-hairline rounded-2xl w-full max-w-lg p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-hairline">
              <div className="flex items-center gap-2">
                <TicketPercent className="w-5 h-5 text-crimson" />
                <h2 className="font-display font-bold text-lg text-ink">
                  Create New Promo / Coupon Code
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-md text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCoupon} className="space-y-4 font-mono text-xs">
              {/* CODE INPUT */}
              <div>
                <label className="block text-ink font-semibold mb-1">Coupon Code *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. FESTIVE30, STARTUP500"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  className="w-full h-10 px-3 rounded-lg bg-neutral-surface border border-hairline font-bold text-sm text-ink focus:outline-none focus:border-crimson uppercase"
                />
              </div>

              {/* DISCOUNT TYPE & VALUE */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-ink font-semibold mb-1">Discount Type</label>
                  <select
                    value={discountType}
                    onChange={(e) => setDiscountType(e.target.value as any)}
                    className="w-full h-10 px-3 rounded-lg bg-neutral-surface border border-hairline text-ink focus:outline-none focus:border-crimson"
                  >
                    <option value="percentage">Percentage (% OFF)</option>
                    <option value="fixed_inr">Flat INR (₹ OFF)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-ink font-semibold mb-1">
                    {discountType === 'percentage' ? 'Percentage (e.g. 20%)' : 'Flat Amount (INR ₹)'} *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    max={discountType === 'percentage' ? 100 : 100000}
                    value={discountValue}
                    onChange={(e) => setDiscountValue(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-lg bg-neutral-surface border border-hairline text-ink font-bold focus:outline-none focus:border-crimson"
                  />
                </div>
              </div>

              {/* MIN ORDER & MAX USAGE LIMIT */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-ink font-semibold mb-1">Min Order Value (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={minOrderValue}
                    onChange={(e) => setMinOrderValue(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-lg bg-neutral-surface border border-hairline text-ink focus:outline-none focus:border-crimson"
                  />
                </div>

                <div>
                  <label className="block text-ink font-semibold mb-1">Max Usages Allowed</label>
                  <input
                    type="number"
                    min="1"
                    value={maxUsageLimit}
                    onChange={(e) => setMaxUsageLimit(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-lg bg-neutral-surface border border-hairline text-ink focus:outline-none focus:border-crimson"
                  />
                </div>
              </div>

              {/* EXPIRY DATE */}
              <div>
                <label className="block text-ink font-semibold mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-neutral-surface border border-hairline text-ink focus:outline-none focus:border-crimson"
                />
              </div>

              {/* ACTIVE CHECKBOX */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="couponActive"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="w-4 h-4 rounded text-crimson focus:ring-crimson cursor-pointer"
                />
                <label htmlFor="couponActive" className="text-xs text-ink cursor-pointer font-semibold">
                  Enable coupon immediately on checkout
                </label>
              </div>

              {/* ACTIONS */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-hairline">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn-secondary text-xs py-2 px-3"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>{submitting ? 'Creating...' : 'Create Coupon'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

