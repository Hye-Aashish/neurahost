'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Server,
  FileText,
  LifeBuoy,
  RefreshCw,
  CreditCard,
  Plus,
  ShoppingBag,
  KeyRound,
} from 'lucide-react';
import { ServiceNode, Ticket, Order } from '@/lib/db';

export default function DashboardOverviewPage() {
  const [services, setServices] = useState<ServiceNode[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<{
    name?: string;
    email?: string;
    walletBalance?: number;
  }>({ name: '', email: '', walletBalance: 0 });

  const loadData = async () => {
    try {
      const [srvRes, tktRes, ordRes, userRes] = await Promise.all([
        fetch('/api/services'),
        fetch('/api/tickets'),
        fetch('/api/orders'),
        fetch('/api/auth/me'),
      ]);
      const [srvData, tktData, ordData, userData] = await Promise.all([
        srvRes.json(),
        tktRes.json(),
        ordRes.json(),
        userRes.json(),
      ]);

      if (srvData.success) setServices(srvData.services || []);
      if (tktData.success) setTickets(tktData.tickets || []);
      if (ordData.success) setOrders(ordData.orders || []);
      if (userData.authenticated && userData.user) setCurrentUser(userData.user);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const primaryNode = services.find((s) => s.status === 'running') || services[0];
  const activeServicesCount = services.filter((s) => s.status === 'running').length;
  const openTickets = tickets.filter((t) => t.status !== 'closed' && t.status !== 'resolved');

  return (
    <div className="space-y-6 max-w-6xl">
      {/* WELCOME BANNER */}
      <div className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-xs">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-crimson-tint text-crimson font-mono text-[11px] font-bold mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-crimson" />
            CUSTOMER ACCOUNT PORTAL
          </div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight">
            Welcome back{currentUser.name ? `, ${currentUser.name}` : ''}!
          </h1>
          <p className="font-body text-xs sm:text-sm text-ink-muted mt-1 max-w-xl">
            Browse and purchase hosting services, manage renewals, download GST invoices, and retrieve your server login credentials.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link href="/dashboard/purchase" className="btn-primary text-xs py-2 px-3.5 shadow-xs flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" />
            <span>Order / Purchase Service</span>
          </Link>
          <Link href="/dashboard/tickets" className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
            <LifeBuoy className="w-3.5 h-3.5" />
            <span>Support Tickets</span>
          </Link>
        </div>
      </div>

      {/* QUICK LAUNCH BAR */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
        <Link
          href="/dashboard/services"
          className="card-clean p-3.5 bg-white border border-hairline rounded-xl hover:border-crimson transition-all flex items-center gap-3 shadow-xs"
        >
          <div className="w-9 h-9 rounded-lg bg-crimson-tint text-crimson flex items-center justify-center shrink-0">
            <Server className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="font-bold text-ink block truncate">My Services</span>
            <span className="text-[10px] text-emerald-700 font-semibold">
              {activeServicesCount} Active
            </span>
          </div>
        </Link>

        <Link
          href="/dashboard/renewals"
          className="card-clean p-3.5 bg-white border border-hairline rounded-xl hover:border-crimson transition-all flex items-center gap-3 shadow-xs"
        >
          <div className="w-9 h-9 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <RefreshCw className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="font-bold text-ink block truncate">Renewals</span>
            <span className="text-[10px] text-ink-muted">Manage Expiry</span>
          </div>
        </Link>

        <Link
          href="/dashboard/invoices"
          className="card-clean p-3.5 bg-white border border-hairline rounded-xl hover:border-crimson transition-all flex items-center gap-3 shadow-xs"
        >
          <div className="w-9 h-9 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="font-bold text-ink block truncate">Invoices</span>
            <span className="text-[10px] text-ink-muted font-medium">
              {orders.length} GST Invoices
            </span>
          </div>
        </Link>

        <Link
          href="/dashboard/billing"
          className="card-clean p-3.5 bg-white border border-hairline rounded-xl hover:border-crimson transition-all flex items-center gap-3 shadow-xs"
        >
          <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <CreditCard className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <span className="font-bold text-ink block truncate">Billing &amp; Wallet</span>
            <span className="text-[10px] text-emerald-700 font-bold">
              ₹{(currentUser.walletBalance ?? 0).toLocaleString('en-IN')} Bal
            </span>
          </div>
        </Link>
      </div>

      {/* PRIMARY SERVICE OVERVIEW (NO SERVER CONTROL BUTTONS) */}
      <div className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl space-y-5 shadow-xs">
        {loading ? (
          <div className="py-8 text-center font-mono text-xs text-ink-muted">
            Loading your active services...
          </div>
        ) : primaryNode ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-hairline gap-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      primaryNode.status === 'running'
                        ? 'bg-emerald-500'
                        : primaryNode.status === 'suspended'
                        ? 'bg-orange-500'
                        : 'bg-rose-500'
                    }`}
                  />
                  <span
                    className={`text-[11px] font-mono font-bold uppercase ${
                      primaryNode.status === 'running'
                        ? 'text-emerald-700'
                        : primaryNode.status === 'suspended'
                        ? 'text-orange-700'
                        : 'text-rose-700'
                    }`}
                  >
                    PRIMARY PURCHASED SERVICE ({primaryNode.status.toUpperCase()})
                  </span>
                </div>
                <h2 className="font-display font-black text-2xl text-ink tracking-tight">
                  {primaryNode.domain} ({primaryNode.planName})
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                <Link
                  href="/dashboard/services"
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5 text-crimson" />
                  <span>View Login Credentials</span>
                </Link>

                <Link
                  href="/dashboard/renewals"
                  className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Renew Service</span>
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 p-4 rounded-xl bg-neutral-surface border border-hairline font-mono text-xs">
              <div>
                <span className="text-ink-muted text-[10px] uppercase block">Server IP Address</span>
                <strong className="text-ink">{primaryNode.ip || 'Being set up'}</strong>
              </div>
              <div>
                <span className="text-ink-muted text-[10px] uppercase block">Location</span>
                <strong className="text-ink">{primaryNode.node || '—'}</strong>
              </div>
              <div>
                <span className="text-ink-muted text-[10px] uppercase block">Next Renewal Date</span>
                <strong className="text-ink">{primaryNode.renewalDate}</strong>
              </div>
              <div>
                <span className="text-ink-muted text-[10px] uppercase block">Renewal Rate</span>
                <strong className="text-crimson font-bold">₹{(primaryNode.monthlyCost || 0).toLocaleString('en-IN')}/mo + GST</strong>
              </div>
            </div>
          </>
        ) : (
          <div className="py-6 text-center space-y-3">
            <ShoppingBag className="w-8 h-8 text-crimson mx-auto" />
            <h3 className="font-display font-bold text-lg text-ink">No Active Hosting Services Yet</h3>
            <p className="font-body text-xs text-ink-muted max-w-md mx-auto">
              Browse our NVMe Hosting, Managed WordPress, Cloud VPS, or Bare-Metal servers to launch your first service.
            </p>
            <Link href="/dashboard/purchase" className="btn-primary text-xs py-2 px-4 inline-flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Browse Hosting Products</span>
            </Link>
          </div>
        )}
      </div>

      {/* RECENT ORDERS & SUPPORT TICKETS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card-clean p-6 bg-white border border-hairline rounded-2xl space-y-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-hairline">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-crimson" />
              <h3 className="font-display font-bold text-base text-ink">Recent Invoices</h3>
            </div>
            <Link href="/dashboard/invoices" className="text-xs font-mono text-crimson hover:underline font-bold">
              View All &rarr;
            </Link>
          </div>

          {orders.length === 0 ? (
            <div className="py-6 text-center text-xs font-mono text-ink-muted">
              No invoices recorded yet.
            </div>
          ) : (
            <div className="space-y-3 font-mono text-xs divide-y divide-hairline">
              {orders.slice(0, 3).map((o) => (
                <div key={o.id} className="pt-2.5 first:pt-0 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-ink block">{o.invoiceNumber}</span>
                    <span className="text-[11px] text-ink-muted">
                      {o.items.map((it) => it.planName).join(', ')}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="font-bold text-emerald-700 block">₹{o.grandTotal?.toLocaleString('en-IN')}</span>
                    <span className="text-[10px] text-ink-muted capitalize">{o.paymentStatus}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card-clean p-6 bg-white border border-hairline rounded-2xl space-y-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-hairline">
            <div className="flex items-center gap-2">
              <LifeBuoy className="w-4 h-4 text-crimson" />
              <h3 className="font-display font-bold text-base text-ink">
                Support Tickets ({openTickets.length} Open)
              </h3>
            </div>
            <Link href="/dashboard/tickets" className="text-xs font-mono text-crimson hover:underline font-bold">
              Manage Tickets &rarr;
            </Link>
          </div>

          {tickets.length === 0 ? (
            <div className="py-6 text-center text-xs font-mono text-ink-muted">
              No support tickets open. Need assistance? Create a ticket anytime.
            </div>
          ) : (
            <div className="space-y-3 font-mono text-xs divide-y divide-hairline">
              {tickets.slice(0, 3).map((t) => (
                <div key={t.id} className="pt-2.5 first:pt-0 flex items-center justify-between">
                  <div className="min-w-0 pr-2">
                    <span className="font-bold text-ink block truncate">{t.subject}</span>
                    <span className="text-[11px] text-ink-muted capitalize">
                      {t.department} • {t.priority} priority
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize shrink-0 ${
                      t.status === 'open'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : t.status === 'in-progress'
                        ? 'bg-blue-50 text-blue-800 border border-blue-200'
                        : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
