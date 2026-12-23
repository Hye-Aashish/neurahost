'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { ShoppingBag, FileText, ExternalLink, RefreshCw, Server, ArrowRight, TicketPercent } from 'lucide-react';
import InvoiceModal from '@/components/InvoiceModal';
import { Order } from '@/lib/db';

export default function ClientOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [error, setError] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/orders');
      const data = await res.json();
      if (!data.success) throw new Error(data.error || 'Orders could not be loaded');
      setOrders(data.orders);
      setError('');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      o.id.toLowerCase().includes(search.toLowerCase()) ||
      o.invoiceNumber.toLowerCase().includes(search.toLowerCase()) ||
      o.items.some((i) => i.planName.toLowerCase().includes(search.toLowerCase()) || (i.domain && i.domain.toLowerCase().includes(search.toLowerCase())));
    const matchesStatus = filterStatus === 'all' || o.orderStatus === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const totalSpent = orders
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((acc, o) => acc + (o.grandTotal || 0), 0);

  const activeOrdersCount = orders.filter((o) => o.orderStatus === 'active').length;

  return (
    <div className="space-y-6 max-w-6xl">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>CLIENT BILLING &amp; SUBSCRIPTION PORTAL</span>
          </div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-ink uppercase tracking-tight">
            My Orders &amp; Subscriptions
          </h1>
          <p className="font-body text-xs text-ink-muted mt-0.5">
            View order history, active cloud server allocations, and download official 18% GST tax receipts.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchOrders}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          <Link href="/pricing" className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-sm">
            <span>+ Order New Service</span>
          </Link>
        </div>
      </div>

      {/* QUICK STATS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono">
        <div className="card-clean p-4 bg-white border border-hairline rounded-xl">
          <div className="text-xs text-ink-muted mb-1 uppercase">Total Orders Placed</div>
          <div className="font-display font-bold text-2xl text-ink">{orders.length}</div>
          <span className="text-[10px] text-ink-muted">All time</span>
        </div>

        <div className="card-clean p-4 bg-white border border-emerald-200 rounded-xl bg-emerald-50/20">
          <div className="text-xs text-emerald-700 font-bold mb-1 uppercase">Active Orders</div>
          <div className="font-display font-bold text-2xl text-emerald-700">{activeOrdersCount}</div>
          <span className="text-[10px] text-emerald-700/80 font-bold">Services running</span>
        </div>

        <div className="card-clean p-4 bg-white border border-hairline rounded-xl">
          <div className="text-xs text-crimson font-bold mb-1 uppercase">Total Expenditure (INR)</div>
          <div className="font-display font-bold text-2xl text-crimson">₹{totalSpent.toLocaleString('en-IN')}</div>
          <span className="text-[10px] text-ink-muted">Paid orders, including 18% GST</span>
        </div>
      </div>

      {/* SEARCH & STATUS FILTER */}
      <div className="card-clean p-3 bg-white border border-hairline rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by Order ID, plan name, or domain..."
          className="w-full sm:w-72 h-9 px-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
        />

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {['all', 'active', 'provisioning', 'suspended', 'cancelled'].map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1 rounded-md font-mono text-xs capitalize whitespace-nowrap transition-colors ${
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

      {/* ORDERS LIST */}
      {loading ? (
        <div className="p-12 text-center font-mono text-xs text-ink-muted card-clean bg-white rounded-xl border border-hairline">
          <RefreshCw className="w-5 h-5 animate-spin text-crimson mx-auto mb-2" />
          Loading your orders...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="card-clean p-12 text-center bg-white border border-hairline rounded-xl font-mono text-xs text-ink-muted space-y-3">
          <ShoppingBag className="w-8 h-8 text-ink-muted mx-auto" />
          <p className="text-sm font-body text-ink">{error || 'No orders matching your criteria.'}</p>
          <Link href="/pricing" className="btn-primary text-xs py-2 px-4 inline-flex items-center gap-1.5">
            <span>Explore High-Speed Plans</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((ord) => (
            <div
              key={ord.id}
              className="card-clean p-6 bg-white border border-hairline rounded-2xl space-y-4 shadow-xs hover:border-crimson/30 transition-all"
            >
              {/* TOP ROW: ORDER ID, DATE, STATUS BADGE */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-hairline gap-2">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold text-ink bg-neutral-surface px-2.5 py-1 rounded border border-hairline">
                    {ord.id}
                  </span>
                  <span className="font-mono text-xs text-ink-muted">
                    {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded uppercase ${
                      ord.orderStatus === 'active'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : ord.orderStatus === 'provisioning'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-rose-50 text-rose-600 border border-rose-200'
                    }`}
                  >
                    ● {ord.orderStatus}
                  </span>
                  <button
                    disabled={ord.paymentStatus !== 'paid'}
                    onClick={() => setSelectedOrder(ord)}
                    className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>View GST Invoice</span>
                  </button>
                </div>
              </div>

              {/* ITEMS IN THIS ORDER */}
              <div className="space-y-2">
                {ord.items.map((it, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-neutral-surface/60 border border-hairline flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs font-mono"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-white border border-hairline flex items-center justify-center shrink-0">
                        <Server className="w-4 h-4 text-crimson" />
                      </div>
                      <div>
                        <div className="font-bold text-ink text-sm">{it.planName}</div>
                        <div className="text-ink-muted text-[11px]">
                          Domain: <strong className="text-ink">{it.domain || 'Not set'}</strong> · Cycle: {it.billingCycle.toUpperCase()}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-right">
                      <div>
                        <div className="font-bold text-ink">₹{it.unitPrice.toLocaleString('en-IN')}</div>
                        <div className="text-[10px] text-ink-muted">per month</div>
                      </div>
                      <Link
                        href="/dashboard/services"
                        className="p-1.5 rounded bg-white border border-hairline text-ink-muted hover:text-crimson hover:border-crimson"
                        title="Open services"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              {/* FINANCIAL SUMMARY & COUPON BENEFIT */}
              <div className="flex flex-wrap items-center justify-between pt-3 border-t border-hairline text-xs font-mono text-ink-muted gap-3">
                <div className="flex items-center gap-3">
                  <span>Payment: <strong className="text-ink uppercase">{ord.paymentMethod}</strong> ({ord.paymentStatus})</span>
                  {ord.couponCode && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[11px]">
                      <TicketPercent className="w-3 h-3" />
                      <span>{ord.couponCode} applied: -₹{ord.discountAmount || 0}</span>
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-4 text-sm font-mono">
                  <span>Subtotal: ₹{ord.subtotal.toLocaleString('en-IN')}</span>
                  <span>GST (18%): ₹{ord.gst18.toLocaleString('en-IN')}</span>
                  <span className="font-bold text-base text-ink">
                    Grand Total: <strong className="text-crimson">₹{ord.grandTotal.toLocaleString('en-IN')}</strong>
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedOrder && <InvoiceModal order={selectedOrder} onClose={() => setSelectedOrder(null)} />}
    </div>
  );
}

