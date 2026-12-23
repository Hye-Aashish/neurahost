'use client';

import { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import Link from 'next/link';
import { AlertCircle, ArrowRight, CheckCircle2, Download, Server } from 'lucide-react';
import confetti from 'canvas-confetti';
import type { Order } from '@/lib/db';

export default function OrderConfirmationPage() {
  const [order, setOrder] = useState<Order | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('order');
    fetch('/api/orders')
      .then((r) => r.json())
      .then((data) => {
        const found = (data.orders || []).find((o: Order) => o.id === id);
        setOrder(found || null);
        setState(found ? 'ready' : 'missing');
        if (found) {
          confetti({ particleCount: 50, spread: 70, origin: { y: 0.35 }, colors: ['#B21236', '#14110F', '#1E7B4F', '#E5E7EB'] });
        }
      })
      .catch(() => setState('missing'));
  }, []);

  return (
    <div className="min-h-screen bg-white text-ink flex flex-col justify-between">
      <div>
        <Navbar />
        <section className="py-16 md:py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface">
          <div className="max-w-2xl mx-auto card-clean p-8 sm:p-12 bg-white border border-hairline rounded-xl text-center shadow-card">
            {state === 'loading' && <p className="font-body text-sm text-ink-muted">Loading your order...</p>}

            {state === 'missing' && (
              <>
                <AlertCircle className="w-10 h-10 text-ink-muted mx-auto mb-4" />
                <h1 className="font-display font-bold text-2xl text-ink mb-2">We could not find that order</h1>
                <p className="font-body text-sm text-ink-muted mb-6">Your orders and invoices are listed in the client portal.</p>
                <Link href="/dashboard/orders" className="btn-primary inline-flex">
                  Open my orders
                </Link>
              </>
            )}

            {state === 'ready' && order && (
              <>
                <div className="w-16 h-16 rounded-full bg-success/10 border border-success/30 flex items-center justify-center mx-auto mb-5">
                  <CheckCircle2 className="w-8 h-8 text-success" />
                </div>
                <span className="inline-block px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono font-semibold text-crimson mb-3">
                  Order {order.id}
                </span>
                <h1 className="font-display font-bold text-3xl sm:text-4xl text-ink tracking-tight mb-3">Payment received</h1>
                <p className="font-body text-sm sm:text-base text-ink-muted max-w-lg mx-auto mb-8">
                  Our team is now setting up your service. Its status changes to running in My Services when the login
                  details are ready.
                </p>

                <div className="rounded-lg bg-neutral-surface border border-hairline text-left font-mono text-xs mb-8 divide-y divide-hairline">
                  {order.items.map((item) => (
                    <div key={item.id} className="p-4 flex justify-between gap-4">
                      <span className="font-semibold text-ink">{item.planName}</span>
                      <span className="text-ink-muted">{item.domain}</span>
                    </div>
                  ))}
                  <div className="p-4 flex justify-between text-ink">
                    <span>Invoice {order.invoiceNumber}</span>
                    <strong>₹{order.grandTotal.toLocaleString('en-IN')} incl. GST</strong>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <Link href="/dashboard/services" className="btn-primary h-11 rounded-md text-sm font-semibold flex items-center justify-center gap-2">
                    <Server className="w-4 h-4" />
                    <span>Go to My Services</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <a href={`/api/orders/${order.id}/invoice`} download className="btn-secondary h-11 rounded-md text-sm font-medium flex items-center justify-center gap-2 border-hairline">
                    <Download className="w-4 h-4 text-crimson" />
                    <span>Download invoice</span>
                  </a>
                </div>
              </>
            )}
          </div>
        </section>
      </div>
      <Footer />
    </div>
  );
}
