'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  TrendingUp,
  Server,
  LifeBuoy,
  Users,
  ShoppingCart,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ArrowUpRight,
  RefreshCw,
  HardDrive,
  Cpu,
  ShieldCheck,
  Zap,
  Building2,
  BarChart3,
  Inbox,
} from 'lucide-react';

interface Stats {
  totalRevenue: number;
  mrr: number;
  activeServers: number;
  suspendedServers?: number;
  cancelledServers?: number;
  openTickets: number;
  criticalTickets: number;
  totalUsers: number;
  totalOrders: number;
  totalResellerAssets?: number;
  resellerProfit?: number;
  totalVendorCostMonthly?: number;
  allocatedVendorCostMonthly?: number;
  stockHoldingCostMonthly?: number;
  resellerRevenueMonthly?: number;
  overallNetProfitMonthly?: number;
  overallMarginPercent?: number;
  unallocatedVendorStockCount?: number;
  allocatedVendorCount?: number;
  vendorBreakdown?: Array<{
    vendorName: string;
    totalUnits: number;
    inStockUnits: number;
    allocatedUnits: number;
    monthlyCost: number;
    monthlyRevenue: number;
    netProfit: number;
    marginPercent: number;
  }>;
  customerProfitability?: Array<{
    clientName: string;
    serviceCount: number;
    monthlyRevenue: number;
    vendorCost: number;
    netProfit: number;
  }>;
  nodes: { [key: string]: number };
  health: string;
}

export default function AdminOverviewPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [recentTickets, setRecentTickets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    try {
      const [resStats, resOrders, resTickets] = await Promise.all([
        fetch('/api/admin/stats'),
        fetch('/api/orders'),
        fetch('/api/tickets'),
      ]);

      const dataStats = await resStats.json();
      const dataOrders = await resOrders.json();
      const dataTickets = await resTickets.json();

      if (dataStats.success) setStats(dataStats.stats);
      if (dataOrders.success) setRecentOrders(dataOrders.orders.slice(0, 5));
      if (dataTickets.success) setRecentTickets(dataTickets.tickets.slice(0, 4));
    } catch (err) {
      console.error('Failed to load admin stats:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleUpdateOrderStatus = async (orderId: string, newStatus: string) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        fetchData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="flex items-center gap-2 font-mono text-xs text-ink-muted">
          <RefreshCw className="w-4 h-4 animate-spin text-crimson" />
          <span>Polling telemetry from Indian cluster nodes...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      {/* HEADER SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1">
            NOC Command Center
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink tracking-tight">
            Infrastructure &amp; Revenue Overview
          </h1>
          <p className="font-body text-xs sm:text-sm text-ink-muted mt-0.5">
            Real-time status across Mumbai, Bengaluru, Delhi &amp; Hyderabad data centers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>

          <Link href="/admin/crm" className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-crimson" />
            <span>Client CRM</span>
          </Link>

          <Link href="/admin/services" className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
            <span>+ Add Service</span>
          </Link>

          <Link href="/admin/servers" className="btn-primary text-xs py-2 px-3.5">
            <span>+ Provision Node</span>
          </Link>
        </div>
      </div>

      {/* 4 TOP KPI METRICS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Total Revenue */}
        <div className="card-clean p-5 bg-white border border-hairline rounded-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-xs text-ink-muted uppercase font-medium">
              Gross Revenue (INR)
            </span>
            <div className="p-2 rounded bg-emerald-50 text-emerald-700">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-ink">
            ₹{stats?.totalRevenue.toLocaleString('en-IN') || '0'}
          </div>
          <div className="flex items-center gap-1 font-mono text-[11px] text-ink-muted mt-2">
            <span className="text-emerald-700 font-bold">18% GST Compliant</span>
            <span>· All invoices settled</span>
          </div>
        </div>

        {/* Metric 2: MRR */}
        <div className="card-clean p-5 bg-white border border-hairline rounded-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-xs text-ink-muted uppercase font-medium">
              Monthly Recurring (MRR)
            </span>
            <div className="p-2 rounded bg-crimson-tint text-crimson">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-ink">
            ₹{stats?.mrr.toLocaleString('en-IN') || '0'}
          </div>
          <div className="flex items-center gap-1 font-mono text-[11px] text-ink-muted mt-2">
            <span className="text-ink font-semibold">{stats?.activeServers} live subscriptions</span>
          </div>
        </div>

        {/* Metric 3: Active Server Nodes */}
        <div className="card-clean p-5 bg-white border border-hairline rounded-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-xs text-ink-muted uppercase font-medium">
              Active Cloud Fleets
            </span>
            <div className="p-2 rounded bg-neutral-surface text-ink">
              <Server className="w-4 h-4" />
            </div>
          </div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-ink">
            {stats?.activeServers || 0}
          </div>
          <div className="flex items-center gap-1 font-mono text-[11px] text-emerald-700 mt-2 font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block" />
            <span>0 packet drops · 99.99% SLA</span>
          </div>
        </div>

        {/* Metric 4: Open NOC Tickets */}
        <div className="card-clean p-5 bg-white border border-hairline rounded-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="font-mono text-xs text-ink-muted uppercase font-medium">
              Support Desk
            </span>
            <div
              className={`p-2 rounded ${
                stats?.criticalTickets ? 'bg-rose-50 text-rose-600' : 'bg-neutral-surface text-ink'
              }`}
            >
              <LifeBuoy className="w-4 h-4" />
            </div>
          </div>
          <div className="font-display font-bold text-2xl sm:text-3xl text-ink">
            {stats?.openTickets || 0}
          </div>
          <div className="flex items-center gap-1 font-mono text-[11px] mt-2">
            {stats?.criticalTickets ? (
              <span className="text-rose-600 font-bold">
                {stats.criticalTickets} Critical Attention
              </span>
            ) : (
              <span className="text-emerald-700 font-medium">All queues normal</span>
            )}
          </div>
        </div>
      </div>

      {/* CLUSTER NODES HEALTH MATRIX */}
      <div className="card-clean p-6 bg-white border border-hairline rounded-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
          <div>
            <h2 className="font-display font-bold text-lg text-ink">
              Indian NOC Data Center Topology
            </h2>
            <p className="text-xs font-mono text-ink-muted">
              Synchronous health &amp; telemetry monitoring across 4 regional availability zones.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-mono font-medium text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Hardware Health: Optimal</span>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { name: 'Mumbai (BOM-1)', tier: 'Tier-4', latency: '0.8 ms', count: stats?.nodes['Mumbai BOM-1'] || 0, load: '32%' },
            { name: 'Bengaluru (BLR-1)', tier: 'Tier-4', latency: '1.4 ms', count: stats?.nodes['Bengaluru BLR-1'] || 0, load: '45%' },
            { name: 'Delhi NCR (DEL-1)', tier: 'Tier-3+', latency: '8.6 ms', count: stats?.nodes['Delhi DEL-1'] || 0, load: '21%' },
            { name: 'Hyderabad (HYD-1)', tier: 'Tier-4', latency: '5.2 ms', count: stats?.nodes['Hyderabad HYD-1'] || 0, load: '14%' },
          ].map((node) => (
            <div key={node.name} className="p-4 rounded-lg bg-neutral-surface border border-hairline font-mono text-xs">
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-ink">{node.name}</span>
                <span className="text-[10px] text-ink-muted">{node.tier}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-ink-muted mb-2">
                <span>Latency to NIXI:</span>
                <span className="text-emerald-700 font-bold">{node.latency}</span>
              </div>
              <div className="flex items-center justify-between text-[11px] text-ink-muted mb-3">
                <span>Active Nodes:</span>
                <span className="font-bold text-ink">{node.count} VMs</span>
              </div>
              {/* Load Bar */}
              <div>
                <div className="flex items-center justify-between text-[10px] text-ink-subtle mb-1">
                  <span>Rack Capacity:</span>
                  <span>{node.load}</span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-hairline overflow-hidden">
                  <div
                    className="h-full bg-crimson rounded-full"
                    style={{ width: node.load }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* VENDOR PROCUREMENT & PROFIT ANALYTICS */}
      <div className="card-clean p-6 bg-white border border-hairline rounded-xl space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-hairline">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <BarChart3 className="w-4 h-4 text-crimson" />
              <h2 className="font-display font-bold text-lg text-ink">
                Vendor Inventory, Cost &amp; Net Profit Analytics
              </h2>
            </div>
            <p className="text-xs font-mono text-ink-muted">
              Real-time P&amp;L comparing vendor procurement costs, unallocated stock holding, and customer resale revenue.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/admin/reseller" className="btn-secondary text-xs py-1.5 px-3 flex items-center gap-1.5">
              <Inbox className="w-3.5 h-3.5 text-amber-700" />
              <span>Manage Vendor Stock ({stats?.unallocatedVendorStockCount || 0})</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 font-mono text-xs">
          <div className="p-4 rounded-lg bg-neutral-surface border border-hairline">
            <span className="text-[11px] text-ink-muted uppercase block mb-1">Vendor Cost / Mo</span>
            <div className="font-display font-bold text-xl text-ink">
              ₹{(stats?.totalVendorCostMonthly || 0).toLocaleString('en-IN')}
            </div>
            <span className="text-[10px] text-ink-muted mt-1 block">
              Allocated: ₹{(stats?.allocatedVendorCostMonthly || 0).toLocaleString('en-IN')} • Stock: ₹{(stats?.stockHoldingCostMonthly || 0).toLocaleString('en-IN')}
            </span>
          </div>

          <div className="p-4 rounded-lg bg-neutral-surface border border-hairline">
            <span className="text-[11px] text-ink-muted uppercase block mb-1">Resale Billing / Mo</span>
            <div className="font-display font-bold text-xl text-crimson">
              ₹{(stats?.resellerRevenueMonthly || 0).toLocaleString('en-IN')}
            </div>
            <span className="text-[10px] text-ink-muted mt-1 block">
              {stats?.allocatedVendorCount || 0} assigned vendor assets
            </span>
          </div>

          <div className={`p-4 rounded-lg border ${(stats?.overallNetProfitMonthly || 0) >= 0 ? 'bg-emerald-50/70 border-emerald-200' : 'bg-rose-50/70 border-rose-200'}`}>
            <span className="text-[11px] uppercase font-bold block mb-1 text-emerald-900">Net Profit / Mo</span>
            <div className={`font-display font-bold text-xl ${(stats?.overallNetProfitMonthly || 0) >= 0 ? 'text-emerald-800' : 'text-rose-800'}`}>
              {(stats?.overallNetProfitMonthly || 0) >= 0 ? '+' : '-'}₹{Math.abs(stats?.overallNetProfitMonthly || 0).toLocaleString('en-IN')}
            </div>
            <span className="text-[10px] text-emerald-800 font-semibold mt-1 block">
              Margin: {stats?.overallMarginPercent || 0}% (Allocated Profit: +₹{(stats?.resellerProfit || 0).toLocaleString('en-IN')})
            </span>
          </div>

          <div className="p-4 rounded-lg bg-amber-50/70 border border-amber-200">
            <span className="text-[11px] text-amber-900 uppercase font-bold block mb-1">In-Stock Inventory</span>
            <div className="font-display font-bold text-xl text-amber-900">
              {stats?.unallocatedVendorStockCount || 0} Units
            </div>
            <span className="text-[10px] text-amber-800 mt-1 block">
              Ready to assign to new customers
            </span>
          </div>
        </div>

        {stats?.vendorBreakdown && stats.vendorBreakdown.length > 0 && (
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="border-b border-hairline text-[10px] uppercase text-ink-muted">
                  <th className="py-2 pr-3">Vendor Name</th>
                  <th className="py-2 px-3">Units (In Stock / Assigned)</th>
                  <th className="py-2 px-3">Vendor Cost / Mo</th>
                  <th className="py-2 px-3">Customer Revenue / Mo</th>
                  <th className="py-2 pl-3 text-right">Net Profit &amp; Margin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {stats.vendorBreakdown.map((vb) => (
                  <tr key={vb.vendorName} className="hover:bg-neutral-surface/50">
                    <td className="py-2.5 pr-3 font-display font-bold text-ink flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-crimson shrink-0" />
                      <span>{vb.vendorName}</span>
                    </td>
                    <td className="py-2.5 px-3 text-ink-muted">
                      <strong className="text-ink">{vb.totalUnits}</strong> ({vb.inStockUnits} Stock / {vb.allocatedUnits} Assigned)
                    </td>
                    <td className="py-2.5 px-3 text-ink whitespace-nowrap">₹{vb.monthlyCost.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 px-3 text-crimson font-semibold whitespace-nowrap">₹{vb.monthlyRevenue.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 pl-3 text-right font-bold whitespace-nowrap">
                      <span className={vb.netProfit >= 0 ? 'text-emerald-700' : 'text-rose-700'}>
                        {vb.netProfit >= 0 ? '+' : '-'}₹{Math.abs(vb.netProfit).toLocaleString('en-IN')}
                      </span>
                      <span className="text-[10px] text-ink-muted ml-1">({vb.marginPercent}%)</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* TWO COLUMN GRID: RECENT ORDERS & CRITICAL TICKETS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* RECENT ORDERS (7 Cols) */}
        <div className="lg:col-span-7 card-clean p-6 bg-white border border-hairline rounded-xl">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display font-bold text-base text-ink">Recent Customer Orders</h2>
              <p className="text-xs text-ink-muted font-mono">B2B GST orders &amp; automatic provisioning.</p>
            </div>
            <Link
              href="/admin/orders"
              className="text-xs font-mono font-medium text-crimson hover:underline flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-hairline font-mono text-[11px] text-ink-muted uppercase">
                <tr>
                  <th className="pb-3">Order / Date</th>
                  <th className="pb-3">Customer</th>
                  <th className="pb-3">Amount</th>
                  <th className="pb-3">Status</th>
                  <th className="pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {recentOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-neutral-surface/60 transition-colors">
                    <td className="py-3 font-mono">
                      <div className="font-semibold text-ink">{ord.id}</div>
                      <span className="text-[10px] text-ink-muted">
                        {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                    </td>
                    <td className="py-3">
                      <div className="font-medium text-ink truncate max-w-[150px]">{ord.userName}</div>
                      <div className="text-[10px] font-mono text-ink-muted">{ord.company || ord.userEmail}</div>
                    </td>
                    <td className="py-3 font-mono font-semibold text-ink">
                      ₹{ord.grandTotal.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase ${
                          ord.orderStatus === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : ord.orderStatus === 'provisioning'
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-neutral-surface text-ink-muted'
                        }`}
                      >
                        {ord.orderStatus}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <select
                        value={ord.orderStatus}
                        onChange={(e) => handleUpdateOrderStatus(ord.id, e.target.value)}
                        className="text-[11px] font-mono px-2 py-1 rounded bg-neutral-surface border border-hairline text-ink focus:outline-none focus:border-crimson"
                      >
                        <option value="active">Active</option>
                        <option value="provisioning">Provisioning</option>
                        <option value="suspended">Suspended</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* NOC TICKETS DESK (5 Cols) */}
        <div className="lg:col-span-5 card-clean p-6 bg-white border border-hairline rounded-xl">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display font-bold text-base text-ink">Active NOC Tickets</h2>
              <p className="text-xs text-ink-muted font-mono">Customer inquiries requiring response.</p>
            </div>
            <Link
              href="/admin/tickets"
              className="text-xs font-mono font-medium text-crimson hover:underline flex items-center gap-1"
            >
              <span>Desk Console</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="space-y-3">
            {recentTickets.map((tck) => (
              <Link
                key={tck.id}
                href="/admin/tickets"
                className="block p-3.5 rounded-lg border border-hairline hover:border-ink/20 hover:bg-neutral-surface/60 transition-colors"
              >
                <div className="flex items-center justify-between mb-1.5 font-mono text-[11px]">
                  <span className="font-bold text-ink">{tck.id}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded uppercase font-bold text-[10px] ${
                      tck.priority === 'critical'
                        ? 'bg-rose-50 text-rose-600'
                        : tck.priority === 'high'
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-neutral-surface text-ink-muted'
                    }`}
                  >
                    {tck.priority}
                  </span>
                </div>
                <h3 className="text-xs font-semibold text-ink line-clamp-1 mb-1">{tck.subject}</h3>
                <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
                  <span>{tck.userName}</span>
                  <span
                    className={`capitalize font-semibold ${
                      tck.status === 'resolved'
                        ? 'text-emerald-700'
                        : tck.status === 'in-progress'
                        ? 'text-amber-700'
                        : 'text-rose-600'
                    }`}
                  >
                    {tck.status}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

