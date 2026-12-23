'use client';

import { useState, useEffect } from 'react';
import { FileText, Download, RefreshCw } from 'lucide-react';
import InvoiceModal from '@/components/InvoiceModal';
import { Order } from '@/lib/db';

export default function InvoicesDashboardPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [userGstin, setUserGstin] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const fetchInvoices = async () => {
    try {
      const [ordRes, meRes] = await Promise.all([fetch('/api/orders'), fetch('/api/auth/me')]);
      const [ordData, meData] = await Promise.all([ordRes.json(), meRes.json()]);
      if (!ordData.success) throw new Error(ordData.error || 'Invoices could not be loaded');
      setOrders(ordData.orders || []);
      setError('');
      if (meData.authenticated && meData.user) setUserGstin(meData.user.gstin || '');
    } catch (err: any) {
      setError(err.message);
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
                    {error || 'No invoices recorded yet.'}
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
                      {inv.paymentStatus !== 'paid' ? (
                        <span className="text-[11px] text-ink-muted">Issued after payment</span>
                      ) : (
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
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedOrder && <InvoiceModal order={selectedOrder} onClose={() => setSelectedOrder(null)} />}
    </div>
  );
}
