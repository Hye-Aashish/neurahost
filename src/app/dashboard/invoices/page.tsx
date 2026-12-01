'use client';

import React, { useState, useEffect } from 'react';
import { FileText, Download, ShieldCheck, Printer, X, RefreshCw } from 'lucide-react';
import { Order } from '@/lib/db';

export default function InvoicesDashboardPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [userGstin, setUserGstin] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const fetchInvoices = async () => {
    try {
      const [ordRes, meRes] = await Promise.all([fetch('/api/orders'), fetch('/api/auth/me')]);
      const [ordData, meData] = await Promise.all([ordRes.json(), meRes.json()]);
      if (ordData.success) setOrders(ordData.orders || []);
      if (meData.authenticated && meData.user) setUserGstin(meData.user.gstin || '');
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, []);

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5" />
            <span>OFFICIAL GST RECEIPTS</span>
          </div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-ink tracking-tight">
            Invoices
          </h1>
          <p className="font-body text-xs text-ink-muted mt-0.5">
            View and download 18% GST compliant tax invoices for all your service orders and renewals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={fetchInvoices}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          {userGstin && (
            <div className="p-2 rounded-lg bg-white border border-hairline font-mono text-xs text-ink">
              <span>Registered GSTIN: <strong className="text-crimson">{userGstin}</strong></span>
            </div>
          )}
        </div>
      </div>

      <div className="card-clean bg-white overflow-hidden border border-hairline rounded-2xl shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left font-body text-xs">
            <thead>
              <tr className="bg-neutral-surface border-b border-hairline font-mono uppercase text-[11px] text-ink-muted tracking-wider">
                <th className="py-3.5 px-5">Invoice #</th>
                <th className="py-3.5 px-5">Date</th>
                <th className="py-3.5 px-5">Service Description</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5">Subtotal (₹)</th>
                <th className="py-3.5 px-5">18% GST (₹)</th>
                <th className="py-3.5 px-5">Total (₹)</th>
                <th className="py-3.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline font-mono">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-ink-muted">
                    Loading invoices...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-ink-muted">
                    No invoices recorded yet.
                  </td>
                </tr>
              ) : (
                orders.map((inv) => (
                  <tr key={inv.id} className="hover:bg-neutral-surface/60 transition-colors">
                    <td className="py-4 px-5 font-bold text-ink">{inv.invoiceNumber}</td>
                    <td className="py-4 px-5 text-ink-muted text-[11px]">
                      {new Date(inv.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-4 px-5 font-medium text-ink font-body">
                      {inv.items.map((it) => it.planName).join(', ')}
                    </td>
                    <td className="py-4 px-5">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          inv.paymentStatus === 'paid'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : inv.paymentStatus === 'failed'
                            ? 'bg-rose-50 text-rose-800 border border-rose-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {inv.paymentStatus}
                      </span>
                    </td>
                    <td className="py-4 px-5 font-semibold text-ink">
                      ₹{inv.subtotal.toLocaleString('en-IN')}
                    </td>
                    <td className="py-4 px-5 text-ink-muted">
                      ₹{inv.gst18.toLocaleString('en-IN')}
                    </td>
                    <td className="py-4 px-5 font-bold text-ink text-sm">
                      ₹{inv.grandTotal.toLocaleString('en-IN')}
                    </td>
                    <td className="py-4 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(inv)}
                          className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5 text-crimson" />
                          <span>View</span>
                        </button>
                        <a
                          href={`/api/orders/${inv.id}/invoice`}
                          download
                          className="btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download</span>
                        </a>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* PRINTABLE GST INVOICE MODAL */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full border border-hairline shadow-2xl overflow-hidden font-body text-xs">
            <div className="p-4 bg-neutral-surface border-b border-hairline flex items-center justify-between">
              <span className="font-mono font-bold text-ink">
                Tax Invoice #{selectedOrder.invoiceNumber}
              </span>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1 rounded-md text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pb-6 border-b border-hairline">
                <div>
                  <div className="text-[10px] font-mono uppercase text-ink-muted mb-1">SUPPLIER</div>
                  <div className="font-bold text-sm text-ink">NeuraHost Cloud Networks Ltd</div>
                  <div className="text-ink-muted mt-1 leading-relaxed">
                    NOC Unit 402, Nesco IT Park, Goregaon East<br />
                    Mumbai, Maharashtra 400063<br />
                    <strong className="text-ink">GSTIN: 27AABCN8940M1Z8</strong>
                  </div>
                </div>

                <div>
                  <div className="text-[10px] font-mono uppercase text-ink-muted mb-1">BILLED TO</div>
                  <div className="font-bold text-sm text-ink">{selectedOrder.userName}</div>
                  <div className="text-ink-muted mt-1 leading-relaxed">
                    {selectedOrder.company || 'Personal Account'}<br />
                    {selectedOrder.gstin && (
                      <strong className="text-ink">GSTIN: {selectedOrder.gstin}</strong>
                    )}
                  </div>
                </div>
              </div>

              <table className="w-full text-left font-mono text-xs">
                <thead className="border-b border-hairline text-ink-muted text-[10px] uppercase">
                  <tr>
                    <th className="pb-2">Plan</th>
                    <th className="pb-2">SAC</th>
                    <th className="pb-2 text-right">Taxable Amt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {selectedOrder.items.map((it, idx) => {
                    const factor =
                      it.billingCycle === 'triennial' ? 36 : it.billingCycle === 'annual' ? 12 : 1;
                    return (
                      <tr key={idx}>
                        <td className="py-2.5 font-medium text-ink">
                          {it.planName}
                          {it.domain && <div className="text-[10px] text-ink-muted">{it.domain}</div>}
                        </td>
                        <td className="py-2.5 text-ink-muted">998315</td>
                        <td className="py-2.5 text-right font-bold text-ink">
                          ₹{(it.unitPrice * factor).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              <div className="border-t border-hairline pt-4 space-y-1.5 text-right font-mono text-xs">
                {selectedOrder.discountAmount ? (
                  <div className="flex justify-between text-emerald-700">
                    <span>Coupon Discount:</span>
                    <span>-₹{selectedOrder.discountAmount.toLocaleString('en-IN')}</span>
                  </div>
                ) : null}
                <div className="flex justify-between text-ink-muted">
                  <span>Subtotal:</span>
                  <span className="font-semibold text-ink">
                    ₹{selectedOrder.subtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-ink-muted">
                  <span>CGST 9%:</span>
                  <span>₹{Math.round(selectedOrder.gst18 / 2).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-ink-muted">
                  <span>SGST 9%:</span>
                  <span>₹{Math.round(selectedOrder.gst18 / 2).toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-sm font-bold border-t border-hairline pt-2 text-crimson">
                  <span>Total (INR):</span>
                  <span>₹{selectedOrder.grandTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-neutral-surface border-t border-hairline flex items-center justify-between">
              <span className="text-[11px] font-mono text-emerald-700 flex items-center gap-1 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>GST Input Tax Credit Eligible</span>
              </span>
              <div className="flex items-center gap-2">
                <a
                  href={`/api/orders/${selectedOrder.id}/invoice`}
                  download
                  className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download HTML</span>
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
