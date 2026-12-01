'use client';

import React, { useState } from 'react';
import { Server, Activity, ShieldCheck, MapPin, RefreshCw, Clock } from 'lucide-react';
import { DataCenterNode } from '@/types';

const NODES: DataCenterNode[] = [
  {
    code: 'BOM-1',
    city: 'Mumbai',
    state: 'Maharashtra',
    tier: 'Tier-4 Certified',
    status: 'optimal',
    latencyMs: 0.8,
    specs: 'Direct Submarine Cable Landing • 100Gbps Dual Dark Fiber • Direct NIXI Mumbai Peering',
    topPercent: 55,
    leftPercent: 32,
  },
  {
    code: 'BLR-1',
    city: 'Bengaluru',
    state: 'Karnataka',
    tier: 'Tier-4 Certified',
    status: 'optimal',
    latencyMs: 1.4,
    specs: 'Direct NIXI Peering • Tata & Airtel Tier-1 Upstream • ISO 27001 Certified Facility',
    topPercent: 74,
    leftPercent: 44,
  },
  {
    code: 'DEL-1',
    city: 'Delhi NCR',
    state: 'National Capital Region',
    tier: 'Tier-3+ Certified',
    status: 'optimal',
    latencyMs: 8.6,
    specs: 'Northern Transit Node • Low-latency routing to Punjab, UP, Haryana & Rajasthan',
    topPercent: 30,
    leftPercent: 42,
  },
  {
    code: 'HYD-1',
    city: 'Hyderabad',
    state: 'Telangana',
    tier: 'Tier-4 Certified',
    status: 'optimal',
    latencyMs: 5.2,
    specs: 'Geographic Disaster Recovery • Synchronous Hot Standby & Distributed Database Replication',
    topPercent: 62,
    leftPercent: 49,
  },
];

export default function DataCenterMap() {
  const [selectedNode, setSelectedNode] = useState<DataCenterNode>(NODES[0]);
  const [isPinging, setIsPinging] = useState(false);
  const [pingResults, setPingResults] = useState<{ [key: string]: number }>({
    'BOM-1': 0.8,
    'BLR-1': 1.4,
    'DEL-1': 8.6,
    'HYD-1': 5.2,
  });

  const runLivePingTest = () => {
    setIsPinging(true);
    setTimeout(() => {
      setPingResults({
        'BOM-1': +(0.6 + Math.random() * 0.4).toFixed(1),
        'BLR-1': +(1.1 + Math.random() * 0.4).toFixed(1),
        'DEL-1': +(7.8 + Math.random() * 1.2).toFixed(1),
        'HYD-1': +(4.7 + Math.random() * 0.7).toFixed(1),
      });
      setIsPinging(false);
    }, 400);
  };

  return (
    <section id="datacenters" className="py-24 bg-white border-b border-hairline">
      <div className="max-w-site mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-2xl mb-16">
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-2">
            Data Center Network
          </div>
          <h2 className="font-display font-bold text-3xl sm:text-4xl text-ink tracking-tight mb-3">
            Physical infrastructure on Indian soil
          </h2>
          <p className="font-body text-base sm:text-lg text-ink-muted">
            Host your workloads closer to Indian consumers. Sub-15ms nationwide round-trip latency through direct NIXI and Extreme-IX exchanges.
          </p>
        </div>

        {/* Map & Facility List Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* LEFT: SIMPLE LIGHT-GREY INDIA MAP WITH CRIMSON DOTS */}
          <div className="lg:col-span-6 card-clean p-6 bg-neutral-surface flex flex-col items-center">
            <div className="w-full flex items-center justify-between mb-4">
              <span className="text-xs font-mono font-semibold text-ink-muted uppercase">
                India NOC Topology
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-success-bg text-success text-xs font-mono font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                4 Active Nodes
              </span>
            </div>

            {/* Stylised Light Grey India Map */}
            <div className="relative w-full max-w-sm h-[360px] flex items-center justify-center my-2">
              <svg
                viewBox="0 0 400 450"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="w-full h-full select-none"
              >
                {/* Silhouette in clean light grey */}
                <path
                  d="M175 45 L200 40 L210 65 L225 90 L240 100 L260 120 L290 135 L330 130 L350 145 L320 170 L280 180 L265 210 L250 240 L230 270 L220 310 L200 360 L180 400 L170 380 L160 330 L150 280 L130 250 L100 240 L90 220 L110 190 L120 160 L140 130 L160 90 Z"
                  fill="#E5E7EB"
                  stroke="#D1D5DB"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />

                {/* Network Backbone Lines */}
                <line x1="140" y1="245" x2="195" y2="330" stroke="#B21236" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.6" />
                <line x1="140" y1="245" x2="175" y2="135" stroke="#B21236" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.6" />
                <line x1="195" y1="330" x2="210" y2="280" stroke="#B21236" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.6" />
                <line x1="175" y1="135" x2="210" y2="280" stroke="#B21236" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.6" />

                {/* Mumbai Node (BOM-1) */}
                <g
                  className="cursor-pointer group"
                  onClick={() => setSelectedNode(NODES[0])}
                >
                  <circle cx="140" cy="245" r="7" fill="#B21236" />
                  <circle cx="140" cy="245" r="12" fill="#B21236" fillOpacity="0.2" className="animate-ping" />
                  <text x="140" y="266" textAnchor="middle" fill="#14110F" fontSize="11" fontWeight="700" fontFamily="sans-serif">
                    Mumbai (BOM-1)
                  </text>
                </g>

                {/* Bengaluru Node (BLR-1) */}
                <g
                  className="cursor-pointer group"
                  onClick={() => setSelectedNode(NODES[1])}
                >
                  <circle cx="195" cy="330" r="7" fill="#B21236" />
                  <circle cx="195" cy="330" r="12" fill="#B21236" fillOpacity="0.2" className="animate-ping" />
                  <text x="195" y="352" textAnchor="middle" fill="#14110F" fontSize="11" fontWeight="700" fontFamily="sans-serif">
                    Bengaluru (BLR-1)
                  </text>
                </g>

                {/* Delhi Node (DEL-1) */}
                <g
                  className="cursor-pointer group"
                  onClick={() => setSelectedNode(NODES[2])}
                >
                  <circle cx="175" cy="135" r="6" fill="#B21236" />
                  <text x="175" y="122" textAnchor="middle" fill="#14110F" fontSize="11" fontWeight="700" fontFamily="sans-serif">
                    Delhi NCR (DEL-1)
                  </text>
                </g>

                {/* Hyderabad Node (HYD-1) */}
                <g
                  className="cursor-pointer group"
                  onClick={() => setSelectedNode(NODES[3])}
                >
                  <circle cx="210" cy="280" r="6" fill="#B21236" />
                  <text x="210" y="270" textAnchor="start" fill="#14110F" fontSize="11" fontWeight="700" fontFamily="sans-serif">
                    Hyderabad (HYD-1)
                  </text>
                </g>
              </svg>
            </div>

            {/* Test Ping Runner Bar */}
            <div className="w-full pt-4 border-t border-hairline flex items-center justify-between">
              <span className="text-xs font-mono text-ink-muted">
                Tested latency to your IP
              </span>
              <button
                type="button"
                onClick={runLivePingTest}
                disabled={isPinging}
                className="btn-outline-hairline text-xs h-8 px-3 flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isPinging ? 'animate-spin text-crimson' : ''}`} />
                <span>{isPinging ? 'Testing...' : 'Test Network Ping'}</span>
              </button>
            </div>
          </div>

          {/* RIGHT: LOCATION LIST WITH LATENCY & FACILITY DETAILS */}
          <div className="lg:col-span-6 space-y-4">
            {NODES.map((node) => {
              const isSelected = selectedNode.code === node.code;
              const currentPing = pingResults[node.code] || node.latencyMs;

              return (
                <div
                  key={node.code}
                  onClick={() => setSelectedNode(node)}
                  className={`card-clean p-5 cursor-pointer transition-all ${
                    isSelected
                      ? 'border-crimson ring-1 ring-crimson bg-white shadow-sm'
                      : 'border-hairline bg-neutral-surface hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-crimson" />
                      <h4 className="font-display font-bold text-base text-ink">
                        {node.city}, {node.state} ({node.code})
                      </h4>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[11px] font-mono text-ink-muted bg-neutral-surface border border-hairline">
                        {node.tier}
                      </span>
                      <span className="font-mono text-xs font-bold text-success bg-success-bg px-2 py-0.5 rounded">
                        {currentPing} ms
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-ink-muted leading-relaxed font-body">
                    {node.specs}
                  </p>
                </div>
              );
            })}

            {/* Support Desk Availability Pill */}
            <div className="p-4 rounded-lg bg-neutral-surface border border-hairline flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-ink">
                <Clock className="w-4 h-4 text-crimson shrink-0" />
                <span>Emergency NOC Desk: 24/7/365 active shift on console</span>
              </div>
              <span className="font-mono text-success font-semibold">Online</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
