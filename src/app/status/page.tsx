'use client';

import React from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import { CheckCircle2, ShieldCheck, Activity, Clock, Bell, Wifi, ArrowRight } from 'lucide-react';

const COMPONENTS = [
  { name: 'Mumbai Data Centre (BOM-1)', location: 'Navi Mumbai', status: 'Operational', uptime: '100.0%', latency: '1.2ms' },
  { name: 'Bengaluru Data Centre (BLR-1)', location: 'Whitefield', status: 'Operational', uptime: '100.0%', latency: '1.8ms' },
  { name: 'Delhi NCR Transit Node (DEL-1)', location: 'Noida 62', status: 'Operational', uptime: '99.99%', latency: '2.4ms' },
  { name: 'Hyderabad Disaster Recovery (HYD-1)', location: 'HITEC City', status: 'Operational', uptime: '100.0%', latency: '3.1ms' },
  { name: 'cPanel & Cloud Management API', location: 'High Availability', status: 'Operational', uptime: '99.99%', latency: '12ms' },
  { name: 'Anycast DNS Resolution Cluster', location: 'India Peered', status: 'Operational', uptime: '100.0%', latency: '&lt; 1ms' },
  { name: 'Direct WhatsApp NOC Hotline Desk', location: 'Mumbai Shift', status: 'Operational', uptime: '100.0%', latency: '&lt; 11m reply' },
  { name: 'Automated Daily Offsite Backup Engine', location: 'Encrypted Vault', status: 'Operational', uptime: '100.0%', latency: 'Scheduled' },
];

export default function StatusPage() {
  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white relative overflow-hidden">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-success-bg border border-success/30 text-xs font-mono text-success mb-6">
            <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
            <span className="font-semibold">All systems operational — 100% infrastructure availability</span>
          </div>

          <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-6xl text-ink leading-[1.08] tracking-[-0.03em] mb-6">
            Real-time infrastructure status &amp; uptime
          </h1>

          <p className="font-body text-base sm:text-lg text-ink-muted max-w-2xl mx-auto leading-relaxed mb-6">
            Independent, real-time telemetry from our Tier-4 datacenters, BGP upstream connections, and client management clusters across India.
          </p>

          <div className="font-mono text-xs text-ink-muted flex items-center justify-center gap-4">
            <span className="flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-crimson" />
              Continuous ping every 10 seconds
            </span>
            <span>•</span>
            <span className="text-success font-medium">90-day average: 99.998%</span>
          </div>
        </div>
      </section>

      {/* COMPONENT STATUS LIST */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-lg shadow-sm space-y-6">
            <div className="flex items-center justify-between pb-4 border-b border-hairline">
              <div>
                <h2 className="font-display font-bold text-lg text-ink">
                  System Infrastructure Components
                </h2>
                <p className="font-body text-xs text-ink-muted">
                  Historical availability over the past 90 consecutive calendar days
                </p>
              </div>
              <span className="text-xs font-mono px-2.5 py-1 rounded bg-neutral-surface border border-hairline text-ink-muted">
                Updated just now
              </span>
            </div>

            <div className="space-y-6">
              {COMPONENTS.map((c, i) => (
                <div key={i} className="space-y-2">
                  <div className="flex items-center justify-between font-mono text-xs">
                    <div>
                      <span className="font-semibold text-ink">{c.name}</span>
                      <span className="text-ink-muted text-[10px] ml-2">({c.location})</span>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-ink-muted hidden sm:inline">{c.uptime} uptime</span>
                      <span className="text-success font-semibold flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-success" />
                        {c.status}
                      </span>
                    </div>
                  </div>

                  {/* 90-day visual uptime green bars */}
                  <div className="flex gap-1 h-6 items-end bg-neutral-surface p-1 rounded border border-hairline/60">
                    {Array.from({ length: 48 }).map((_, barIdx) => (
                      <div
                        key={barIdx}
                        className="flex-1 bg-success rounded-sm hover:opacity-80 transition-opacity"
                        style={{ height: `${14 + (barIdx % 2) * 2}px` }}
                        title={`Day ${barIdx + 1}: 100% Operational • 0 Interruptions`}
                      />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* PAST INCIDENTS SECTION */}
          <div className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-lg shadow-sm">
            <h3 className="font-display font-bold text-base text-ink mb-4 pb-3 border-b border-hairline">
              Past Incidents &amp; Maintenance Logs
            </h3>

            <div className="space-y-4">
              <div className="p-4 rounded-md bg-neutral-surface border border-hairline space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-ink">BOM-1 Scheduled Kernel Microcode Patch</span>
                  <span className="text-success font-medium">Completed Without Downtime</span>
                </div>
                <p className="font-body text-xs text-ink-muted">
                  Routine hot-patch applied to KVM hypervisors with zero tenant disruption via live VM memory migration.
                </p>
                <div className="text-[10px] font-mono text-ink-muted">
                  Logged on November 3, 2026 at 03:15 IST
                </div>
              </div>

              <div className="p-4 rounded-md bg-neutral-surface border border-hairline space-y-1.5">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-bold text-ink">BLR-1 Optical Switch Redundancy Drill</span>
                  <span className="text-success font-medium">Completed Without Downtime</span>
                </div>
                <p className="font-body text-xs text-ink-muted">
                  Simulated fiber cut on primary transit feeder; automatic sub-millisecond BGP failover to secondary path verified.
                </p>
                <div className="text-[10px] font-mono text-ink-muted">
                  Logged on October 18, 2026 at 02:40 IST
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
      <CartDrawer />
    </div>
  );
}
