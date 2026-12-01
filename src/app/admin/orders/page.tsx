'use client';

import React, { useState, useEffect } from 'react';
import {
  ShoppingCart,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  Printer,
  Download,
  X,
  ExternalLink,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';
import { Order } from '@/lib/db';

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/orders');
      const data = await res.json();
      if (data.success) {
        setOrders(data.orders);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleStatusChange = async (orderId: string, status: Order['orderStatus']) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        fetchOrders();
        if (selectedOrder && selectedOrder.id === orderId) {
          setSelectedOrder({ ...selectedOrder, orderStatus: status });
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredOrders = orders.filter((o) => {
    const matchesSearch =
      o.id.toLowerCase().includes(search.toLowerCase()) ||
      o.userName.toLowerCase().includes(search.toLowerCase()) ||
      o.userEmail.toLowerCase().includes(search.toLowerCase()) ||
      (o.company && o.company.toLowerCase().includes(search.toLowerCase())) ||
      (o.gstin && o.gstin.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus = filterStatus === 'all' || o.orderStatus === filterStatus;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1">
            Financial Ledger &amp; Subscriptions
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink tracking-tight">
            Orders &amp; 18% GST Invoices
          </h1>
          <p className="font-body text-xs sm:text-sm text-ink-muted mt-0.5">
            Manage customer subscriptions, verify tax invoices, and control provisioning states.
          </p>
        </div>

        <button
          onClick={fetchOrders}
          className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 self-start sm:self-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh</span>
        </button>
      </div>

      {/* SEARCH & FILTERS */}
      <div className="card-clean p-4 bg-white border border-hairline rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by order ID, customer name, GSTIN or email..."
            className="w-full h-10 pl-9 pr-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-xs text-ink-muted">Filter:</span>
          {['all', 'active', 'provisioning', 'suspended'].map((st) => (
            <button
              key={st}
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 rounded-md font-mono text-xs capitalize transition-colors ${
                filterStatus === st
                  ? 'bg-crimson text-white font-semibold'
                  : 'bg-neutral-surface text-ink-muted hover:text-ink border border-hairline'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* ORDERS TABLE */}
      <div className="card-clean bg-white border border-hairline rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-surface border-b border-hairline font-mono text-[11px] text-ink-muted uppercase">
              <tr>
                <th className="py-3.5 px-4">Order ID</th>
                <th className="py-3.5 px-4">Customer &amp; Company</th>
                <th className="py-3.5 px-4">Hosting Items</th>
                <th className="py-3.5 px-4">Payment</th>
                <th className="py-3.5 px-4">Total (Inc GST)</th>
                <th className="py-3.5 px-4">Provision State</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-ink-muted font-mono">
                    No orders found matching the filter criteria.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-neutral-surface/60 transition-colors">
                    <td className="py-3.5 px-4 font-mono">
                      <div className="font-bold text-ink">{ord.id}</div>
                      <div className="text-[10px] text-ink-muted">
                        {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-ink">{ord.userName}</div>
                      <div className="text-[11px] text-ink-muted">{ord.company || ord.userEmail}</div>
                      {ord.gstin && (
                        <span className="font-mono text-[10px] text-crimson bg-crimson-tint/50 px-1.5 py-0.2 rounded mt-0.5 inline-block">
                          GSTIN: {ord.gstin}
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px]">
                      {ord.items.map((i, idx) => (
                        <div key={idx} className="truncate max-w-[200px]">
                          <span className="font-medium text-ink">{i.planName}</span>
                          {i.domain && <div className="text-ink-muted text-[10px]">{i.domain}</div>}
                        </div>
                      ))}
                    </td>

                    <td className="py-3.5 px-4 font-mono uppercase text-[11px]">
                      <span className="font-semibold text-ink">{ord.paymentMethod}</span>
                      <div className="text-emerald-700 text-[10px] font-bold">PAID</div>
                    </td>

                    <td className="py-3.5 px-4 font-mono">
                      <div className="font-bold text-sm text-ink">
                        ₹{ord.grandTotal.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-ink-muted">
                        (₹{ord.subtotal} + ₹{ord.gst18} GST)
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-mono font-bold uppercase ${
                          ord.orderStatus === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : ord.orderStatus === 'provisioning'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {ord.orderStatus}
                      </span>
                    </td>

                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        onClick={() => setSelectedOrder(ord)}
                        className="btn-secondary text-[11px] py-1 px-2.5 inline-flex items-center gap-1"
                      >
                        <FileText className="w-3 h-3" />
                        <span>GST Invoice</span>
                      </button>

                      <select
                        value={ord.orderStatus}
                        onChange={(e) => handleStatusChange(ord.id, e.target.value as any)}
                        className="text-[11px] font-mono px-2 py-1 rounded bg-neutral-surface border border-hairline text-ink focus:outline-none focus:border-crimson"
                      >
                        <option value="active">Active</option>
                        <option value="provisioning">Provisioning</option>
                        <option value="suspended">Suspended</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* GST INVOICE MODAL */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-2xl w-full border border-hairline shadow-2xl overflow-hidden font-body text-xs">
            {/* INVOICE HEADER BAR */}
            <div className="p-4 bg-neutral-surface border-b border-hairline flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-crimson" />
                <span className="font-mono font-bold text-ink">
                  Tax Invoice #{selectedOrder.invoiceNumber}
                </span>
              </div>
              <button
                onClick={() => setSelectedOrder(null)}
                className="p-1 rounded-md text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* INVOICE PRINTABLE DOCUMENT */}
            <div className="p-6 sm:p-8 space-y-6">
              {/* SUPPLIER & BUYER HEADER */}
              <div className="grid grid-cols-2 gap-6 pb-6 border-b border-hairline">
                <div>
                  <div className="text-[10px] font-mono uppercase text-ink-muted mb-1">
                    SUPPLIER (SERVICE PROVIDER)
                  </div>
                  <div className="font-bold text-sm text-ink">NeuraHost Cloud Networks Ltd</div>
                  <div className="text-ink-muted mt-1 leading-relaxed">
                    NOC Unit 402, Nesco IT Park, Goregaon East<br />
                    Mumbai, Maharashtra 400063<br />
                    <strong className="text-ink">GSTIN: 27AABCN8940M1Z8</strong>
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-mono uppercase text-ink-muted mb-1">
                    BUYER (BILLED TO)
                  </div>
                  <div className="font-bold text-sm text-ink">{selectedOrder.userName}</div>
                  <div className="text-ink-muted mt-1 leading-relaxed">
                    {selectedOrder.company || 'Individual Client'}<br />
                    Email: {selectedOrder.userEmail}<br />
                    <strong className="text-ink">
                      GSTIN: {selectedOrder.gstin || 'B2C (Unregistered)'}
                    </strong>
                  </div>
                </div>
              </div>

              {/* INVOICE METADATA */}
              <div className="grid grid-cols-3 gap-4 font-mono text-[11px] bg-neutral-surface p-3 rounded-lg border border-hairline">
                <div>
                  <span className="text-ink-muted block text-[10px]">Invoice Date:</span>
                  <span className="font-semibold text-ink">
                    {new Date(selectedOrder.createdAt).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block text-[10px]">Payment Method:</span>
                  <span className="font-semibold text-ink uppercase">
                    {selectedOrder.paymentMethod} (PAID)
                  </span>
                </div>
                <div>
                  <span className="text-ink-muted block text-[10px]">Place of Supply:</span>
                  <span className="font-semibold text-ink">Maharashtra (27)</span>
                </div>
              </div>

              {/* ITEM TABLE */}
              <table className="w-full text-left font-mono text-xs">
                <thead className="border-b border-hairline text-ink-muted text-[10px] uppercase">
                  <tr>
                    <th className="pb-2">Description / Plan</th>
                    <th className="pb-2">SAC Code</th>
                    <th className="pb-2">Cycle</th>
                    <th className="pb-2 text-right">Taxable Amt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {selectedOrder.items.map((it, idx) => (
                    <tr key={idx}>
                      <td className="py-2.5 font-medium text-ink">
                        {it.planName}
                        {it.domain && <div className="text-[10px] text-ink-muted">{it.domain}</div>}
                      </td>
                      <td className="py-2.5 text-ink-muted">998315</td>
                      <td className="py-2.5 capitalize">{it.billingCycle}</td>
                      <td className="py-2.5 text-right font-bold text-ink">
                        ₹{(it.unitPrice * (it.billingCycle === 'annual' ? 12 : 1)).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* TAX SUMMARY */}
              <div className="border-t border-hairline pt-4 space-y-1.5 text-right font-mono text-xs">
                <div className="flex justify-between text-ink-muted">
                  <span>Subtotal Taxable Value:</span>
                  <span className="font-semibold text-ink">
                    ₹{selectedOrder.subtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-ink-muted">
                  <span>Central GST (CGST 9%):</span>
                  <span>₹{Math.round(selectedOrder.gst18 / 2).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-ink-muted">
                  <span>State GST (SGST 9%):</span>
                  <span>₹{Math.round(selectedOrder.gst18 / 2).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-ink border-t border-hairline pt-2 text-crimson">
                  <span>Total Amount Paid (INR):</span>
                  <span>₹{selectedOrder.grandTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            {/* MODAL FOOTER */}
            <div className="p-4 bg-neutral-surface border-t border-hairline flex items-center justify-between">
              <span className="text-[11px] font-mono text-emerald-700 flex items-center gap-1 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>100% Tax Deductible ITC Input Credit Compliant</span>
              </span>
              <button
                onClick={() => window.print()}
                className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

