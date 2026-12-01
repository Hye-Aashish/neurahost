'use client';

import React, { useState, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Server,
  Building2,
  Filter,
  Search,
  User,
  ArrowRight,
  RotateCcw,
  Sparkles,
  X,
  Plus,
  Edit,
  DollarSign,
  Shield,
  Layers,
  Check,
} from 'lucide-react';
import { ServiceNode, ResellerAsset } from '@/lib/db';

interface CalendarEvent {
  id: string;
  sourceType: 'service' | 'reseller_asset';
  name: string;
  domain: string;
  ip: string;
  clientName: string;
  clientEmail: string;
  clientCompany?: string;
  dateStr: string; // YYYY-MM-DD
  rateINR: number;
  billingCycle: string;
  status: string;
  autoRenew: boolean;
  datacenter: string;
  daysRemaining: number;
}

export default function AdminCalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Calendar Date State (Current viewing month/year)
  const [currentDate, setCurrentDate] = useState(() => new Date(2026, 10, 1)); // November 2026

  // View state: 'grid' or 'agenda'
  const [viewMode, setViewMode] = useState<'grid' | 'agenda'>('grid');

  // Filters
  const [search, setSearch] = useState('');
  const [filterClient, setFilterClient] = useState('all');
  const [filterType, setFilterType] = useState('all');
  const [filterUrgency, setFilterUrgency] = useState('all');

  // Modal State for Editing / Managing Renewal & Expiry
  const [selectedEvent, setSelectedEvent] = useState<CalendarEvent | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editRate, setEditRate] = useState<number>(0);
  const [editStatus, setEditStatus] = useState<string>('active');
  const [editAutoRenew, setEditAutoRenew] = useState<boolean>(true);
  const [adminNote, setAdminNote] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const fetchCalendarData = async () => {
    try {
      const [srvRes, resRes] = await Promise.all([
        fetch('/api/services'),
        fetch('/api/reseller'),
      ]);

      const srvData = await srvRes.json();
      const resData = await resRes.json();

      const combinedEvents: CalendarEvent[] = [];
      const todayMs = Date.now();

      // 1. Process regular cloud services
      if (srvData.success && Array.isArray(srvData.services)) {
        srvData.services.forEach((s: ServiceNode) => {
          const rawDate = s.renewalDate || '2026-11-14';
          const targetDateMs = new Date(rawDate).getTime();
          const daysLeft = Math.ceil((targetDateMs - todayMs) / (1000 * 60 * 60 * 24));

          combinedEvents.push({
            id: s.id,
            sourceType: 'service',
            name: s.planName,
            domain: s.domain,
            ip: s.ip,
            clientName: s.userName || 'Client',
            clientEmail: '',
            dateStr: rawDate.slice(0, 10),
            rateINR: s.monthlyCost || 399,
            billingCycle: 'monthly',
            status: s.status,
            autoRenew: true,
            datacenter: s.node,
            daysRemaining: daysLeft,
          });
        });
      }

      // 2. Process leased reseller assets
      if (resData.success && Array.isArray(resData.assets)) {
        resData.assets.forEach((a: ResellerAsset) => {
          const rawDate = a.serviceExpiryDate || a.vendorRenewalDate || '2026-11-20';
          const targetDateMs = new Date(rawDate).getTime();
          const daysLeft = Math.ceil((targetDateMs - todayMs) / (1000 * 60 * 60 * 24));

          combinedEvents.push({
            id: a.id,
            sourceType: 'reseller_asset',
            name: a.serviceName,
            domain: a.serverIpOrHost || '195.201.88.140',
            ip: a.serverIpOrHost || '195.201.88.140',
            clientName: a.clientName || 'Unallocated Inventory',
            clientEmail: a.clientEmail || '',
            clientCompany: a.clientCompany,
            dateStr: rawDate.slice(0, 10),
            rateINR: a.clientSellingPriceINR || 0,
            billingCycle: a.clientBillingCycle || 'monthly',
            status: a.status,
            autoRenew: a.autoRenew,
            datacenter: a.datacenterLocation,
            daysRemaining: daysLeft,
          });
        });
      }

      setEvents(combinedEvents);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCalendarData();
  }, []);

  const showNotification = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  // Open Edit Modal
  const openEditModal = (event: CalendarEvent) => {
    setSelectedEvent(event);
    setEditDate(event.dateStr);
    setEditRate(event.rateINR);
    setEditStatus(event.status);
    setEditAutoRenew(event.autoRenew);
    setAdminNote('');
  };

  // Quick Extension Shortcut Helper
  const handleExtendByDays = (days: number) => {
    const base = editDate ? new Date(editDate) : new Date();
    base.setDate(base.getDate() + days);
    const yyyy = base.getFullYear();
    const mm = String(base.getMonth() + 1).padStart(2, '0');
    const dd = String(base.getDate()).padStart(2, '0');
    const newDateStr = `${yyyy}-${mm}-${dd}`;
    setEditDate(newDateStr);
    setEditStatus('active');
    showNotification(`Date adjusted by +${days} days: ${newDateStr}`);
  };

  // Save changes to MongoDB Atlas
  const handleSaveRenewal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent || !editDate) return;

    setIsSaving(true);
    try {
      if (selectedEvent.sourceType === 'service') {
        const normalizedServiceStatus =
          editStatus === 'active' || editStatus === 'grace_period' || editStatus === 'expiring_soon'
            ? 'running'
            : editStatus === 'expired'
            ? 'suspended'
            : editStatus;
        // Update service in Atlas
        const res = await fetch(`/api/services/${selectedEvent.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            renewalDate: editDate,
            monthlyCost: Number(editRate),
            status: normalizedServiceStatus,
          }),
        });
        if (res.ok) {
          showNotification(`Service ${selectedEvent.domain} renewal date updated to ${editDate}.`);
        }
      } else {
        // Update reseller asset
        const res = await fetch('/api/reseller', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id: selectedEvent.id,
            updates: {
              serviceExpiryDate: editDate,
              clientSellingPriceINR: Number(editRate),
              status: editStatus,
              autoRenew: editAutoRenew,
            },
          }),
        });
        if (res.ok) {
          showNotification(`Asset ${selectedEvent.name} expiry date updated to ${editDate}.`);
        }
      }

      await fetchCalendarData();
      setSelectedEvent(null);
    } catch (err) {
      alert('Error updating renewal date');
    } finally {
      setIsSaving(false);
    }
  };

  // Month navigation helpers
  const prevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const resetToToday = () => {
    setCurrentDate(new Date());
  };

  // Calendar Grid Calculations
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-indexed
  const monthName = currentDate.toLocaleString('default', { month: 'long' });

  // First day of current month (0=Sun, 1=Mon, ..., 6=Sat)
  const firstDayIndex = new Date(year, month, 1).getDay();
  // Total days in current month
  const totalDays = new Date(year, month + 1, 0).getDate();
  // Total days in previous month (for padding)
  const prevMonthDays = new Date(year, month, 0).getDate();

  // Filter events
  const filteredEvents = events.filter((e) => {
    const matchesSearch =
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.domain.toLowerCase().includes(search.toLowerCase()) ||
      e.clientName.toLowerCase().includes(search.toLowerCase()) ||
      e.ip.toLowerCase().includes(search.toLowerCase());

    const matchesClient = filterClient === 'all' || e.clientName.toLowerCase().includes(filterClient.toLowerCase());
    const matchesType = filterType === 'all' || e.sourceType === filterType;

    let matchesUrgency = true;
    if (filterUrgency === 'critical') matchesUrgency = e.daysRemaining <= 7 && e.daysRemaining >= 0;
    if (filterUrgency === 'expired') matchesUrgency = e.daysRemaining < 0;
    if (filterUrgency === 'active') matchesUrgency = e.daysRemaining > 7;

    return matchesSearch && matchesClient && matchesType && matchesUrgency;
  });

  // Calculate summary metrics
  const totalRenewalsThisMonth = filteredEvents.filter((e) => {
    const d = new Date(e.dateStr);
    return d.getFullYear() === year && d.getMonth() === month;
  });

  const monthlyRenewalPipeline = totalRenewalsThisMonth.reduce((sum, e) => sum + (e.rateINR || 0), 0);
  const urgentCount = filteredEvents.filter((e) => e.daysRemaining <= 7 && e.daysRemaining >= 0).length;
  const expiredCount = filteredEvents.filter((e) => e.daysRemaining < 0).length;

  // Unique clients for dropdown
  const uniqueClients = Array.from(new Set(events.map((e) => e.clientName).filter(Boolean)));

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* TOAST NOTIFICATION */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-ink text-white font-mono text-xs px-4 py-3 rounded-xl shadow-lg border border-hairline flex items-center gap-2 animate-bounce-short">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <CalendarIcon className="w-3.5 h-3.5" />
            <span>CLIENT SUBSCRIPTION LIFECYCLE &amp; EXPIRY MANAGER</span>
          </div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-ink uppercase tracking-tight">
            Renewals &amp; Expiry Calendar
          </h1>
          <p className="font-body text-xs text-ink-muted mt-0.5">
            View client server renewal dates, override expirations, grant grace periods, and customize renewal pricing.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchCalendarData}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          {/* View switcher */}
          <div className="inline-flex items-center p-1 rounded-lg bg-white border border-hairline font-mono text-xs shadow-xs">
            <button
              onClick={() => setViewMode('grid')}
              className={`px-3 py-1.5 rounded-md font-bold transition-all ${
                viewMode === 'grid'
                  ? 'bg-crimson text-white shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Month Grid
            </button>
            <button
              onClick={() => setViewMode('agenda')}
              className={`px-3 py-1.5 rounded-md font-bold transition-all ${
                viewMode === 'agenda'
                  ? 'bg-crimson text-white shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Agenda List
            </button>
          </div>
        </div>
      </div>

      {/* TOP ANALYTICS STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 font-mono">
        <div className="card-clean p-4 bg-white border border-hairline rounded-xl shadow-xs">
          <div className="text-xs text-ink-muted mb-1 uppercase flex items-center justify-between">
            <span>{monthName} Renewals</span>
            <CalendarIcon className="w-3.5 h-3.5 text-crimson" />
          </div>
          <div className="font-display font-bold text-2xl text-ink">
            {totalRenewalsThisMonth.length} Subscriptions
          </div>
          <span className="text-[10px] text-ink-muted">Due for renewal this month</span>
        </div>

        <div className="card-clean p-4 bg-white border border-hairline rounded-xl shadow-xs">
          <div className="text-xs text-ink-muted mb-1 uppercase flex items-center justify-between">
            <span>Expected Revenue</span>
            <DollarSign className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="font-display font-bold text-2xl text-emerald-700">
            ₹{monthlyRenewalPipeline.toLocaleString('en-IN')}
          </div>
          <span className="text-[10px] text-emerald-700 font-semibold">Billed in Indian INR</span>
        </div>

        <div className="card-clean p-4 bg-white border border-hairline rounded-xl shadow-xs">
          <div className="text-xs text-ink-muted mb-1 uppercase flex items-center justify-between">
            <span>Urgent Expirations</span>
            <AlertCircle className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="font-display font-bold text-2xl text-amber-600">
            {urgentCount} Clients
          </div>
          <span className="text-[10px] text-amber-700 font-semibold">&lt; 7 Days Remaining</span>
        </div>

        <div className="card-clean p-4 bg-white border border-hairline rounded-xl shadow-xs">
          <div className="text-xs text-ink-muted mb-1 uppercase flex items-center justify-between">
            <span>Expired / Overdue</span>
            <Clock className="w-3.5 h-3.5 text-rose-600" />
          </div>
          <div className="font-display font-bold text-2xl text-rose-600">
            {expiredCount} Subscriptions
          </div>
          <span className="text-[10px] text-rose-700 font-semibold">Requires Admin Extension</span>
        </div>
      </div>

      {/* SEARCH & FILTERS BAR */}
      <div className="card-clean p-4 bg-white border border-hairline rounded-xl space-y-3 font-mono text-xs shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="sm:col-span-5 relative">
            <Search className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by domain, IP, or client name..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
            />
          </div>

          <div className="sm:col-span-3">
            <select
              value={filterClient}
              onChange={(e) => setFilterClient(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
            >
              <option value="all">All Clients ({uniqueClients.length})</option>
              {uniqueClients.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
            >
              <option value="all">All Service Types</option>
              <option value="service">Cloud VPS / Web Hosting</option>
              <option value="reseller_asset">Bare-Metal Leased Nodes</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <select
              value={filterUrgency}
              onChange={(e) => setFilterUrgency(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none font-bold"
            >
              <option value="all">All Timelines</option>
              <option value="critical">Critical (&lt; 7 Days)</option>
              <option value="expired">Expired / Overdue</option>
              <option value="active">Active (&gt; 7 Days)</option>
            </select>
          </div>
        </div>
      </div>

      {/* MAIN VIEW AREA: GRID OR AGENDA */}
      {viewMode === 'grid' ? (
        <div className="card-clean bg-white border border-hairline rounded-2xl overflow-hidden shadow-xs">
          {/* MONTH HEADER NAVIGATION */}
          <div className="p-4 sm:p-6 border-b border-hairline flex items-center justify-between bg-neutral-surface/40">
            <div className="flex items-center gap-3">
              <h2 className="font-display font-black text-2xl text-ink tracking-tight">
                {monthName} {year}
              </h2>
              <span className="font-mono text-xs px-2.5 py-0.5 rounded-full bg-white border border-hairline font-bold text-crimson">
                {totalRenewalsThisMonth.length} Scheduled
              </span>
            </div>

            <div className="flex items-center gap-2 font-mono text-xs">
              <button
                onClick={prevMonth}
                className="p-2 rounded-lg border border-hairline bg-white hover:bg-neutral-surface text-ink transition-colors"
                title="Previous Month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                onClick={resetToToday}
                className="px-3 py-1.5 rounded-lg border border-hairline bg-white hover:bg-neutral-surface font-bold text-ink transition-colors"
              >
                Today
              </button>

              <button
                onClick={nextMonth}
                className="p-2 rounded-lg border border-hairline bg-white hover:bg-neutral-surface text-ink transition-colors"
                title="Next Month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* CALENDAR TABLE GRID */}
          <div className="grid grid-cols-7 border-b border-hairline bg-neutral-surface text-center font-mono text-[11px] font-bold text-ink-muted uppercase tracking-wider py-2.5">
            <div>Sun</div>
            <div>Mon</div>
            <div>Tue</div>
            <div>Wed</div>
            <div>Thu</div>
            <div>Fri</div>
            <div>Sat</div>
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-hairline bg-neutral-surface/20 min-h-[560px]">
            {/* Previous Month Padding Cells */}
            {Array.from({ length: firstDayIndex }).map((_, i) => {
              const dayNum = prevMonthDays - firstDayIndex + i + 1;
              return (
                <div
                  key={`prev-${i}`}
                  className="min-h-[110px] p-2 bg-neutral-surface/60 text-ink-muted/40 font-mono text-xs"
                >
                  <span>{dayNum}</span>
                </div>
              );
            })}

            {/* Current Month Active Day Cells */}
            {Array.from({ length: totalDays }).map((_, i) => {
              const dayNum = i + 1;
              const cellDateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;

              // Match events on this day
              const dayEvents = filteredEvents.filter((e) => e.dateStr === cellDateStr);

              // Check if today
              const isToday =
                new Date().getFullYear() === year &&
                new Date().getMonth() === month &&
                new Date().getDate() === dayNum;

              return (
                <div
                  key={`day-${dayNum}`}
                  className={`min-h-[110px] p-2 transition-colors relative flex flex-col justify-between ${
                    isToday ? 'bg-crimson-tint/30' : 'bg-white hover:bg-neutral-surface/40'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-xs">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-bold ${
                        isToday ? 'bg-crimson text-white shadow-xs' : 'text-ink'
                      }`}
                    >
                      {dayNum}
                    </span>

                    {dayEvents.length > 0 && (
                      <span className="text-[10px] text-ink-muted font-bold">
                        {dayEvents.length} due
                      </span>
                    )}
                  </div>

                  {/* EVENTS LISTED ON THIS DAY */}
                  <div className="space-y-1.5 my-1.5 overflow-hidden">
                    {dayEvents.map((ev) => {
                      const isCritical = ev.daysRemaining <= 7 && ev.daysRemaining >= 0;
                      const isExpired = ev.daysRemaining < 0;

                      return (
                        <div
                          key={ev.id}
                          onClick={() => openEditModal(ev)}
                          className={`p-1.5 rounded-lg border text-[11px] font-mono cursor-pointer transition-all hover:scale-[1.02] shadow-xs ${
                            isExpired
                              ? 'bg-rose-50 text-rose-900 border-rose-300'
                              : isCritical
                              ? 'bg-amber-50 text-amber-900 border-amber-300'
                              : 'bg-emerald-50 text-emerald-900 border-emerald-300'
                          }`}
                          title={`Click to Manage: ${ev.clientName} - ${ev.name} (₹${ev.rateINR})`}
                        >
                          <div className="flex items-center justify-between font-bold truncate">
                            <span className="truncate">{ev.clientName}</span>
                            <span>₹{ev.rateINR}</span>
                          </div>
                          <div className="text-[10px] text-ink-muted truncate">
                            {ev.domain}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="text-right">
                    <button
                      onClick={() => {
                        // Create draft event for this day
                        setSelectedEvent({
                          id: `draft-${Date.now()}`,
                          sourceType: 'service',
                          name: 'Custom Service Extension',
                          domain: 'custom-node.in',
                          ip: '103.182.204.14',
                          clientName: 'Rahul Verma',
                          clientEmail: 'rahul@vermatech.in',
                          dateStr: cellDateStr,
                          rateINR: 399,
                          billingCycle: 'monthly',
                          status: 'active',
                          autoRenew: true,
                          datacenter: 'Mumbai BOM-1',
                          daysRemaining: 30,
                        });
                        setEditDate(cellDateStr);
                        setEditRate(399);
                        setEditStatus('active');
                        setEditAutoRenew(true);
                      }}
                      className="text-[10px] font-mono text-ink-muted/50 hover:text-crimson font-bold"
                      title="Adjust / Add Renewal for this Date"
                    >
                      + Adjust
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* AGENDA LIST VIEW */
        <div className="card-clean bg-white border border-hairline rounded-2xl overflow-hidden shadow-xs">
          <div className="p-4 border-b border-hairline flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-ink">
              Chronological Subscriptions &amp; Expirations Agenda
            </h2>
            <span className="font-mono text-xs text-ink-muted">
              {filteredEvents.length} Total Monitored Nodes
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="bg-neutral-surface border-b border-hairline text-ink-muted uppercase text-[10px]">
                  <th className="py-3 px-4">Expiry Date</th>
                  <th className="py-3 px-4">Client Name &amp; Company</th>
                  <th className="py-3 px-4">Service / Node</th>
                  <th className="py-3 px-4">Assigned IP</th>
                  <th className="py-3 px-4">Renewal Rate</th>
                  <th className="py-3 px-4">Status &amp; Timeline</th>
                  <th className="py-3 px-4 text-right">Admin Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {filteredEvents
                  .sort((a, b) => new Date(a.dateStr).getTime() - new Date(b.dateStr).getTime())
                  .map((ev) => {
                    const isCritical = ev.daysRemaining <= 7 && ev.daysRemaining >= 0;
                    const isExpired = ev.daysRemaining < 0;

                    return (
                      <tr key={ev.id} className="hover:bg-neutral-surface/50">
                        <td className="py-3.5 px-4 font-bold text-crimson">
                          {ev.dateStr}
                        </td>
                        <td className="py-3.5 px-4 font-body">
                          <strong className="text-ink">{ev.clientName}</strong>
                          <span className="block text-[11px] text-ink-muted font-mono">
                            {ev.clientCompany || ev.clientEmail}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-body">
                          <span className="font-semibold text-ink">{ev.name}</span>
                          <span className="block text-[10px] text-ink-muted font-mono">
                            {ev.datacenter}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-ink-muted">{ev.ip}</td>
                        <td className="py-3.5 px-4 font-bold text-ink">
                          ₹{ev.rateINR.toLocaleString('en-IN')}/{ev.billingCycle}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              isExpired
                                ? 'bg-rose-50 text-rose-800 border border-rose-200'
                                : isCritical
                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            }`}
                          >
                            {isExpired
                              ? `Overdue (${Math.abs(ev.daysRemaining)}d ago)`
                              : isCritical
                              ? `Expiring in ${ev.daysRemaining} days`
                              : `${ev.daysRemaining} days left`}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <button
                            onClick={() => openEditModal(ev)}
                            className="btn-primary text-xs py-1 px-3 inline-flex items-center gap-1 shadow-xs"
                          >
                            <Edit className="w-3 h-3" />
                            <span>Manage Expiry</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MANAGE RENEWAL & EXPIRY MODAL ("Admin apne hisab se manage kr sake") */}
      {selectedEvent && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveRenewal}
            className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl max-w-lg w-full space-y-6 shadow-2xl my-8"
          >
            <div className="flex items-start justify-between pb-3 border-b border-hairline">
              <div>
                <span className="text-[11px] font-mono font-bold text-crimson uppercase tracking-wider">
                  ADMIN EXPIRY &amp; RENEWAL OVERRIDE
                </span>
                <h3 className="font-display font-black text-2xl text-ink">
                  {selectedEvent.name}
                </h3>
                <span className="font-mono text-xs text-ink-muted">
                  Client: <strong>{selectedEvent.clientName}</strong> ({selectedEvent.domain})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="p-1.5 rounded-lg bg-neutral-surface border border-hairline text-ink hover:text-crimson"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* QUICK EXTENSION SHORTCUT BUTTONS */}
            <div className="space-y-2 font-mono text-xs">
              <span className="text-ink font-bold block uppercase tracking-wider text-[11px] text-ink-muted">
                ⚡ 1-Click Extension Shortcuts:
              </span>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => handleExtendByDays(7)}
                  className="py-1.5 px-2 rounded-lg bg-neutral-surface border border-hairline text-center hover:bg-crimson hover:text-white transition-colors"
                >
                  +7 Days (Grace)
                </button>
                <button
                  type="button"
                  onClick={() => handleExtendByDays(15)}
                  className="py-1.5 px-2 rounded-lg bg-neutral-surface border border-hairline text-center hover:bg-crimson hover:text-white transition-colors"
                >
                  +15 Days (Buffer)
                </button>
                <button
                  type="button"
                  onClick={() => handleExtendByDays(30)}
                  className="py-1.5 px-2 rounded-lg bg-neutral-surface border border-hairline text-center hover:bg-crimson hover:text-white transition-colors"
                >
                  +1 Month
                </button>
                <button
                  type="button"
                  onClick={() => handleExtendByDays(90)}
                  className="py-1.5 px-2 rounded-lg bg-neutral-surface border border-hairline text-center hover:bg-crimson hover:text-white transition-colors"
                >
                  +3 Months (Quarter)
                </button>
                <button
                  type="button"
                  onClick={() => handleExtendByDays(180)}
                  className="py-1.5 px-2 rounded-lg bg-neutral-surface border border-hairline text-center hover:bg-crimson hover:text-white transition-colors"
                >
                  +6 Months
                </button>
                <button
                  type="button"
                  onClick={() => handleExtendByDays(365)}
                  className="py-1.5 px-2 rounded-lg bg-neutral-surface border border-hairline text-center hover:bg-crimson hover:text-white transition-colors font-bold"
                >
                  +1 Year (Annual)
                </button>
              </div>
            </div>

            {/* FORM INPUTS */}
            <div className="space-y-4 font-mono text-xs pt-1 border-t border-hairline">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">
                    Service Expiry / Renewal Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink font-bold text-sm focus:border-crimson focus:outline-none"
                  />
                  <span className="text-[10px] text-ink-muted mt-1 block">
                    Choose any exact calendar date
                  </span>
                </div>

                <div>
                  <label className="block text-ink font-semibold mb-1">
                    Renewal Amount (INR ₹) *
                  </label>
                  <input
                    type="number"
                    required
                    value={editRate}
                    onChange={(e) => setEditRate(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink font-bold text-sm focus:border-crimson focus:outline-none"
                  />
                  <span className="text-[10px] text-ink-muted mt-1 block">
                    Override negotiated client rate
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">
                    Lifecycle Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink font-bold focus:border-crimson focus:outline-none"
                  >
                    <option value="active">Active (Running)</option>
                    <option value="expiring_soon">Expiring Soon (Alert Notice)</option>
                    <option value="grace_period">Grace Period (Admin Extended)</option>
                    <option value="suspended">Suspended (Unpaid Lock)</option>
                    <option value="cancelled">Cancelled (Terminated Billing)</option>
                    <option value="expired">Expired (Decommissioning)</option>
                  </select>
                </div>

                <div className="flex flex-col justify-center pt-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editAutoRenew}
                      onChange={(e) => setEditAutoRenew(e.target.checked)}
                      className="rounded text-crimson"
                    />
                    <span className="font-semibold text-ink">Auto-Renew Enabled</span>
                  </label>
                  <span className="text-[10px] text-ink-muted mt-1">
                    Auto-charges client wallet on date
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-ink font-semibold mb-1">
                  Admin Internal Note (Audit Trail)
                </label>
                <textarea
                  rows={2}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="e.g. Extended by 15 days upon client request via phone call"
                  className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                />
              </div>
            </div>

            {/* MODAL ACTIONS */}
            <div className="flex items-center justify-between pt-4 border-t border-hairline">
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="btn-secondary text-xs py-2 px-3"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSaving}
                className="btn-primary text-xs py-2 px-5 flex items-center gap-1.5 shadow-sm"
              >
                <span>{isSaving ? 'Saving...' : 'Save & Update Renewal Date'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
