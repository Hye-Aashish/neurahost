'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  CreditCard,
  FileText,
  Download,
  CheckCircle2,
  ShieldCheck,
  X,
  RefreshCw,
  Wallet,
  Building2,
  ArrowUpRight,
  ArrowDownLeft,
  AlertCircle,
} from 'lucide-react';
import { Order, WalletTransaction } from '@/lib/db';

export default function BillingDashboardPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [user, setUser] = useState<{
    name?: string;
    email?: string;
    company?: string;
    gstin?: string;
    address?: string;
    city?: string;
    state?: string;
  }>({});

  // Add Funds Modal
  const [showAddFunds, setShowAddFunds] = useState(false);
  const [fundAmount, setFundAmount] = useState<number>(1000);
  const [fundMethod, setFundMethod] = useState<'upi' | 'card' | 'netbanking'>('upi');
  const [fundProcessing, setFundProcessing] = useState(false);
  const [fundError, setFundError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      const [ordRes, walletRes, userRes] = await Promise.all([
        fetch('/api/orders'),
        fetch('/api/wallet'),
        fetch('/api/auth/me'),
      ]);

      const [ordData, walletData, userData] = await Promise.all([
        ordRes.json(),
        walletRes.json(),
        userRes.json(),
      ]);

      if (ordData.success) setOrders(ordData.orders || []);
      if (walletData.success) {
        setWalletBalance(walletData.walletBalance ?? 0);
        setTransactions(walletData.transactions || []);
      }
      if (userData.authenticated && userData.user) setUser(userData.user);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const showNotification = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  const handleAddFunds = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fundAmount || fundAmount < 100) {
      setFundError('Minimum top-up amount is ₹100.');
      return;
    }

    setFundProcessing(true);
    setFundError(null);

    try {
      const res = await fetch('/api/wallet', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountINR: Number(fundAmount),
          paymentMethod: fundMethod,
          idempotencyKey: `topup_${Date.now()}_${fundAmount}`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setWalletBalance(data.walletBalance ?? walletBalance + Number(fundAmount));
        await fetchData();
        setShowAddFunds(false);
        showNotification(`₹${Number(fundAmount).toLocaleString('en-IN')} credited to your Wallet!`);
      } else {
        setFundError(data.error || 'Failed to add funds.');
      }
    } catch {
      setFundError('Network error processing wallet top-up.');
    } finally {
      setFundProcessing(false);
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
            <CreditCard className="w-3.5 h-3.5" />
            <span>WALLET &amp; PAYMENT LEDGER</span>
          </div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight">
            Billing &amp; Wallet
          </h1>
          <p className="font-body text-xs text-ink-muted mt-0.5">
            Manage prepaid cloud wallet credits, review transaction history, billing details, and payment records.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchData}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setFundError(null);
              setShowAddFunds(true);
            }}
            className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-sm"
          >
            <Wallet className="w-4 h-4" />
            <span>+ Add Funds to Wallet</span>
          </button>
        </div>
      </div>

      {/* TOP CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-mono">
        <div className="card-clean p-5 bg-white border border-hairline rounded-xl space-y-2 shadow-xs">
          <div className="text-xs text-ink-muted uppercase flex items-center justify-between">
            <span>Wallet Balance</span>
            <Wallet className="w-4 h-4 text-crimson" />
          </div>
          <div className="font-display font-black text-3xl text-emerald-700">
            ₹{walletBalance.toLocaleString('en-IN')}
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-[10px] text-ink-muted">Available for renewals &amp; orders</span>
            <button
              type="button"
              onClick={() => setShowAddFunds(true)}
              className="text-xs font-bold text-crimson hover:underline"
            >
              + Top-up
            </button>
          </div>
        </div>

        <div className="card-clean p-5 bg-white border border-hairline rounded-xl space-y-2 shadow-xs">
          <div className="text-xs text-ink-muted uppercase flex items-center justify-between">
            <span>Billing Profile</span>
            <Building2 className="w-4 h-4 text-ink-muted" />
          </div>
          <div className="font-display font-bold text-base text-ink truncate">
            {user.company || user.name || 'Account Holder'}
          </div>
          <div className="text-[11px] text-ink-muted truncate">
            {user.gstin ? `GSTIN: ${user.gstin}` : 'No GSTIN configured'}
          </div>
          <Link href="/dashboard/profile" className="text-[11px] font-bold text-crimson hover:underline inline-block">
            Edit Billing Details &rarr;
          </Link>
        </div>

        <div className="card-clean p-5 bg-white border border-hairline rounded-xl space-y-2 shadow-xs">
          <div className="text-xs text-ink-muted uppercase flex items-center justify-between">
            <span>Tax Invoices &amp; Receipts</span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="font-display font-black text-3xl text-ink">{orders.length}</div>
          <Link href="/dashboard/invoices" className="text-[11px] font-bold text-crimson hover:underline inline-block">
            Open All Invoices &rarr;
          </Link>
        </div>
      </div>

      {/* TRANSACTION HISTORY */}
      <div className="card-clean bg-white border border-hairline rounded-2xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-hairline flex items-center justify-between">
          <h2 className="font-display font-bold text-base text-ink">Wallet Transaction History</h2>
          <span className="font-mono text-xs text-ink-muted">{transactions.length} entries</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-xs">
            <thead>
              <tr className="bg-neutral-surface border-b border-hairline font-mono uppercase text-[11px] text-ink-muted">
                <th className="py-3 px-5">Transaction ID</th>
                <th className="py-3 px-5">Date</th>
                <th className="py-3 px-5">Description</th>
                <th className="py-3 px-5">Method</th>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline font-mono">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-ink-muted">
                    Loading wallet transactions...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-ink-muted">
                    No wallet transactions recorded yet. Top up credits or place an order to see entries here.
                  </td>
                </tr>
              ) : (
                transactions.map((txn) => (
                  <tr key={txn.id} className="hover:bg-neutral-surface/50">
                    <td className="py-3.5 px-5 font-bold text-ink">{txn.id}</td>
                    <td className="py-3.5 px-5 text-ink-muted text-[11px]">
                      {new Date(txn.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3.5 px-5 font-body text-ink">{txn.description}</td>
                    <td className="py-3.5 px-5 uppercase text-ink-muted">{txn.paymentMethod}</td>
                    <td className="py-3.5 px-5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          txn.status === 'completed'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}
                      >
                        {txn.status}
                      </span>
                    </td>
                    <td
                      className={`py-3.5 px-5 text-right font-bold ${
                        txn.type === 'credit' ? 'text-emerald-700' : 'text-ink'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        {txn.type === 'credit' ? (
                          <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <ArrowUpRight className="w-3.5 h-3.5 text-crimson" />
                        )}
                        {txn.type === 'credit' ? '+' : '-'}₹{txn.amountINR.toLocaleString('en-IN')}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PAYMENT RECORDS / RECENT INVOICES */}
      <div className="card-clean bg-white border border-hairline rounded-2xl overflow-hidden shadow-xs">
        <div className="p-5 border-b border-hairline flex items-center justify-between">
          <h2 className="font-display font-bold text-base text-ink">Payment Records &amp; Invoice History</h2>
          <Link href="/dashboard/invoices" className="font-mono text-xs text-crimson font-bold hover:underline">
            All Invoices &rarr;
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-xs">
            <thead>
              <tr className="bg-neutral-surface border-b border-hairline font-mono uppercase text-[11px] text-ink-muted">
                <th className="py-3 px-5">Invoice #</th>
                <th className="py-3 px-5">Items</th>
                <th className="py-3 px-5">Method</th>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5">Total</th>
                <th className="py-3 px-5 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline font-mono">
              {orders.slice(0, 6).map((ord) => (
                <tr key={ord.id} className="hover:bg-neutral-surface/50">
                  <td className="py-3.5 px-5 font-bold text-ink">{ord.invoiceNumber}</td>
                  <td className="py-3.5 px-5 font-body text-ink">
                    {ord.items.map((it) => it.planName).join(', ')}
                  </td>
                  <td className="py-3.5 px-5 uppercase text-ink-muted">{ord.paymentMethod}</td>
                  <td className="py-3.5 px-5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        ord.paymentStatus === 'paid'
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-rose-50 text-rose-800'
                      }`}
                    >
                      {ord.paymentStatus}
                    </span>
                  </td>
                  <td className="py-3.5 px-5 font-bold text-ink">₹{ord.grandTotal.toLocaleString('en-IN')}</td>
                  <td className="py-3.5 px-5 text-right">
                    <a
                      href={`/api/orders/${ord.id}/invoice`}
                      download
                      className="btn-secondary text-xs py-1 px-2.5 inline-flex items-center gap-1"
                    >
                      <Download className="w-3 h-3 text-crimson" />
                      <span>Download</span>
                    </a>
                  </td>
                </tr>
              ))}
              {orders.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-ink-muted">
                    No payment records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD FUNDS MODAL */}
      {showAddFunds && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleAddFunds}
            className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl max-w-md w-full space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-hairline">
              <div>
                <span className="text-[11px] font-mono font-bold text-crimson uppercase">WALLET TOP-UP</span>
                <h3 className="font-display font-bold text-xl text-ink">Add Funds to Wallet</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddFunds(false)}
                className="p-1 rounded bg-neutral-surface border border-hairline text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {fundError && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-mono text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{fundError}</span>
              </div>
            )}

            <div className="space-y-4 font-mono text-xs">
              <div>
                <label className="block font-semibold text-ink mb-1.5">Amount (INR) *</label>
                <input
                  type="number"
                  min={100}
                  max={500000}
                  required
                  value={fundAmount}
                  onChange={(e) => setFundAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                />
                <div className="flex gap-2 mt-2">
                  {[500, 1000, 2500, 5000].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setFundAmount(preset)}
                      className="px-2.5 py-1 rounded border border-hairline bg-neutral-surface hover:border-crimson text-ink font-semibold"
                    >
                      +₹{preset.toLocaleString('en-IN')}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-ink mb-1.5">Payment Method</label>
                <select
                  value={fundMethod}
                  onChange={(e) => setFundMethod(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                >
                  <option value="upi">UPI / Instant QR</option>
                  <option value="card">Debit / Credit Card</option>
                  <option value="netbanking">NetBanking (Corporate)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-hairline">
              <button
                type="button"
                onClick={() => setShowAddFunds(false)}
                className="btn-secondary text-xs py-2 px-4"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={fundProcessing}
                className="btn-primary text-xs py-2 px-5"
              >
                {fundProcessing ? 'Crediting...' : `Add ₹${fundAmount.toLocaleString('en-IN')}`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
