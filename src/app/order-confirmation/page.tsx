'use client';

import React, { useEffect, useState } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import Link from 'next/link';
import { CheckCircle2, Terminal, Download, ArrowRight } from 'lucide-react';
import confetti from 'canvas-confetti';

const PROVISION_LOGS = [
  '[0.1s] Authenticating order payment with NPCI / Gateway...',
  '[0.4s] Assigning physical server slot in Mumbai BOM-1 Rack 04...',
  '[0.9s] Initializing NVMe storage partition (XFS formatted)...',
  '[1.4s] Generating 256-bit Let’s Encrypt wildcard certificates...',
  '[1.9s] Configuring LiteSpeed & Redis object caching daemons...',
  '[2.5s] Allocating clean dedicated IPv4: 103.182.204.88...',
  '[3.1s] SERVER STATUS: READY • Service active in My Services!',
];

export default function OrderConfirmationPage() {
  const [logs, setLogs] = useState<string[]>([]);
  const [orderNumber] = useState(() => Math.floor(100000 + Math.random() * 900000));

  useEffect(() => {
    try {
      confetti({
        particleCount: 50,
        spread: 70,
        origin: { y: 0.35 },
        colors: ['#B21236', '#14110F', '#1E7B4F', '#E5E7EB'],
      });
    } catch {}

    PROVISION_LOGS.forEach((log, i) => {
      setTimeout(() => {
        setLogs((prev) => [...prev, log]);
      }, (i + 1) * 350);
    });
  }, []);

  return (
    <div className="min-h-screen bg-white text-ink flex flex-col justify-between">
      <div>
        <Navbar />

        <section className="py-16 md:py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface">
          <div className="max-w-2xl mx-auto">
            <div className="card-clean p-8 sm:p-12 bg-white border border-hairline rounded-xl text-center mb-8 shadow-card">
              <div className="w-16 h-16 rounded-full bg-success/10 border border-success/30 flex items-center justify-center mx-auto mb-5">
                <CheckCircle2 className="w-8 h-8 text-success" />
              </div>

              <span className="inline-block px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono font-semibold text-crimson mb-3">
                Order #NH-{orderNumber} Confirmed
              </span>

              <h1 className="font-display font-bold text-3xl sm:text-4xl text-ink tracking-tight mb-3">
                Your infrastructure is live
              </h1>

              <p className="font-body text-sm sm:text-base text-ink-muted max-w-lg mx-auto mb-8">
                Welcome to NeuraHost. Your server has been provisioned on our Mumbai Tier-4 rack array. Your official GST tax invoice has been emailed to your account.
              </p>

              {/* LIVE PROVISIONING TERMINAL LOGS */}
              <div className="p-4 rounded-lg bg-ink text-white font-mono text-xs text-left shadow-inner space-y-1.5 mb-8 max-h-56 overflow-y-auto">
                <div className="text-white/60 pb-1.5 border-b border-white/10 flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-crimson" />
                  <span>NOC Provisioning Daemon (bom-1-worker-02)</span>
                </div>
                {logs.map((log, i) => (
                  <div key={i} className="text-white/90 font-mono text-[11px]">
                    {log}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <Link
                  href="/dashboard/invoices"
                  className="btn-primary h-11 rounded-md text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <span>View Invoices &amp; Orders</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>

                <Link
                  href="/dashboard/services"
                  className="btn-secondary h-11 rounded-md text-sm font-medium flex items-center justify-center gap-2 border-hairline"
                >
                  <Terminal className="w-4 h-4 text-crimson" />
                  <span>Go to My Services</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>

      <Footer />
    </div>
  );
}
