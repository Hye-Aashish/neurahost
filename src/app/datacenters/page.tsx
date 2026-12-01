'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import CartDrawer from '@/components/CartDrawer';
import DataCenterMap from '@/components/DataCenterMap';
import { Server, Activity, ShieldCheck, Zap, Download, Wifi, CheckCircle2, ArrowRight } from 'lucide-react';

const NODES_DETAILED = [
  {
    code: 'BOM-1 (Mumbai Flagship)',
    location: 'Navi Mumbai, Maharashtra',
    image: 'https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=800&q=80',
    tier: 'Tier-4 Certified',
    power: '2N+1 Modular UPS + 72-Hour On-Site Diesel Turbines',
    cooling: 'N+2 Closed-Loop Evaporative Chillers (18.5°C constant)',
    transit: 'Tata Communications, Airtel, Jio, Direct NIXI Mumbai Peering',
    security: 'Biometric Palm Scanner, 24/7 Armed Guard, Mantrap Access',
    testIP: '103.182.204.14',
    ping: '1.2ms',
    capacity: '10,000+ Blades',
  },
  {
    code: 'BLR-1 (Bengaluru Silicon Hub)',
    location: 'Whitefield, Bengaluru, Karnataka',
    image: 'https://images.unsplash.com/photo-1544197150-b99a580bb7a8?auto=format&fit=crop&w=800&q=80',
    tier: 'Tier-4 Certified',
    power: '2N Dual-Grid Dedicated Feeds + 48-Hour Generator Backup',
    cooling: 'Chilled Water CRAC Units with Hot Aisle Containment',
    transit: 'Direct Peering with Google, Cloudflare, NIXI Bengaluru',
    security: 'Multi-layer Biometric, CCTV with 90-day archive',
    testIP: '103.182.205.88',
    ping: '1.8ms',
    capacity: '8,500+ Blades',
  },
  {
    code: 'DEL-1 (Delhi NCR Transit Node)',
    location: 'Noida Sector 62, Uttar Pradesh',
    image: 'https://images.unsplash.com/photo-1587560699334-cc4ff634909a?auto=format&fit=crop&w=800&q=80',
    tier: 'Tier-3+ Certified',
    power: 'N+1 Redundant Power Paths + Dual Substation Backup',
    cooling: 'High-Efficiency Free Cooling Technology',
    transit: 'Airtel & Vodafone Enterprise Upstream + NIXI Delhi',
    security: 'Physical Security Personnel + Perimeter Fencing',
    testIP: '103.182.206.12',
    ping: '2.4ms',
    capacity: '5,000+ Blades',
  },
  {
    code: 'HYD-1 (Hyderabad Disaster Recovery)',
    location: 'HITEC City, Hyderabad, Telangana',
    image: 'https://images.unsplash.com/photo-1504639725590-34d0984388bd?auto=format&fit=crop&w=800&q=80',
    tier: 'Tier-4 Certified',
    power: 'Dual Independent Substation Feeds + Dedicated Generators',
    cooling: 'Precision In-Row Liquid Cooling Loops',
    transit: 'Direct Synchronous 400G Fiber to Mumbai BOM-1',
    security: 'Tier-4 Compliant Physical Perimeter Safeguards',
    testIP: '103.182.207.50',
    ping: '3.1ms',
    capacity: '6,200+ Blades',
  },
];

export default function DataCentersPage() {
  const [copiedIp, setCopiedIp] = useState<string | null>(null);

  const copyIp = (ip: string) => {
    navigator.clipboard.writeText(ip);
    setCopiedIp(ip);
    setTimeout(() => setCopiedIp(null), 2000);
  };

  return (
    <div className="min-h-screen bg-white text-ink">
      <Navbar />

      {/* HERO SECTION */}
      <section className="py-16 md:py-24 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-white relative overflow-hidden">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-neutral-surface border border-hairline text-xs font-mono text-ink-muted mb-6">
            <span className="w-2 h-2 rounded-full bg-crimson" />
            <span>Tier-4 Enterprise Infrastructure Across India</span>
          </div>
          
          <h1 className="font-display font-extrabold text-3xl sm:text-5xl lg:text-6xl text-ink leading-[1.08] tracking-[-0.03em] mb-6">
            Our datacenters & physical facilities
          </h1>
          
          <p className="font-body text-base sm:text-lg text-ink-muted max-w-2xl mx-auto leading-relaxed mb-8">
            We operate physical enterprise hardware inside India&apos;s most reliable Tier-4 certified facilities with submarine cable landings, dual-grid power, and direct NIXI peering.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-mono text-ink-muted">
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-neutral-surface border border-hairline">
              <CheckCircle2 className="w-3.5 h-3.5 text-success" />
              100% Owned Hardware
            </span>
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-neutral-surface border border-hairline">
              <CheckCircle2 className="w-3.5 h-3.5 text-success" />
              2N+1 Redundant Power
            </span>
            <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-neutral-surface border border-hairline">
              <CheckCircle2 className="w-3.5 h-3.5 text-success" />
              400 Gbps Submarine Transit
            </span>
          </div>
        </div>
      </section>

      {/* INTERACTIVE MAP INTEGRATION */}
      <DataCenterMap />

      {/* DETAILED FACILITY SPECS WITH REAL PHOTOGRAPHY */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 border-b border-hairline bg-neutral-surface">
        <div className="max-w-site mx-auto">
          <div className="max-w-2xl mb-14">
            <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-2">
              Physical Facilities
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-4xl text-ink tracking-tight mb-3">
              Built to withstand power loss, floods, and transit cuts
            </h2>
            <p className="font-body text-base text-ink-muted">
              Explore the technical engineering specifications of each active datacenter campus in our Indian network.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {NODES_DETAILED.map((node, i) => (
              <div key={i} className="card-clean overflow-hidden bg-white border border-hairline rounded-lg flex flex-col group">
                {/* REAL DATACENTER IMAGE HEADER */}
                <div className="relative h-56 w-full bg-neutral-900 overflow-hidden">
                  <Image
                    src={node.image}
                    alt={node.code}
                    fill
                    className="object-cover object-center group-hover:scale-105 transition-transform duration-700"
                    sizes="(max-width: 768px) 100vw, 600px"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
                  
                  <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/70 backdrop-blur-md text-xs font-mono text-white border border-white/10">
                      <span className="w-2 h-2 rounded-full bg-success animate-pulse" />
                      {node.tier}
                    </span>
                    <span className="px-2.5 py-1 rounded bg-crimson/90 backdrop-blur-md text-xs font-mono text-white font-medium">
                      {node.capacity}
                    </span>
                  </div>

                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <h3 className="font-display font-bold text-xl text-white tracking-tight">
                      {node.code}
                    </h3>
                    <p className="text-xs text-white/80 font-mono mt-0.5">
                      {node.location}
                    </p>
                  </div>
                </div>

                {/* SPECIFICATIONS GRID */}
                <div className="p-6 flex-1 flex flex-col justify-between">
                  <div className="space-y-4 font-mono text-xs">
                    <div>
                      <span className="text-ink-muted block text-[10px] uppercase font-semibold">Power Redundancy</span>
                      <span className="text-ink font-medium">{node.power}</span>
                    </div>
                    <div>
                      <span className="text-ink-muted block text-[10px] uppercase font-semibold">HVAC & Cooling</span>
                      <span className="text-ink font-medium">{node.cooling}</span>
                    </div>
                    <div>
                      <span className="text-ink-muted block text-[10px] uppercase font-semibold">Network Upstream</span>
                      <span className="text-ink font-medium">{node.transit}</span>
                    </div>
                    <div>
                      <span className="text-ink-muted block text-[10px] uppercase font-semibold">Physical Security</span>
                      <span className="text-ink font-medium">{node.security}</span>
                    </div>
                  </div>

                  {/* BENCHMARK TEST IP ROW */}
                  <div className="mt-6 pt-4 border-t border-hairline flex items-center justify-between">
                    <div className="text-xs font-mono text-ink-muted">
                      <span>Test IP: </span>
                      <button
                        onClick={() => copyIp(node.testIP)}
                        className="font-semibold text-ink hover:text-crimson transition-colors underline decoration-dotted ml-1"
                        title="Click to copy test IP"
                      >
                        {node.testIP}
                      </button>
                      {copiedIp === node.testIP && (
                        <span className="text-success text-[10px] ml-2">Copied!</span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-success">
                      <span className="w-1.5 h-1.5 rounded-full bg-success" />
                      {node.ping} SLA
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA BANNER */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-white border-b border-hairline">
        <div className="max-w-4xl mx-auto p-8 rounded-lg bg-neutral-surface border border-hairline text-center">
          <h3 className="font-display font-bold text-2xl text-ink mb-2">
            Need a custom cabinet or colocation setup?
          </h3>
          <p className="font-body text-base text-ink-muted max-w-xl mx-auto mb-6">
            We provide full-rack, half-rack, and cross-connect colocation services inside Mumbai BOM-1 and Bengaluru BLR-1.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <Link href="/contact" className="btn-primary">
              <span>Contact Datacenter Sales</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="/dedicated" className="btn-secondary">
              <span>View Bare Metal Servers</span>
            </Link>
          </div>
        </div>
      </section>

      <Footer />
      <CartDrawer />
    </div>
  );
}
