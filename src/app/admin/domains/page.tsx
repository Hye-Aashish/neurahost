'use client';

import React, { useState, useEffect } from 'react';
import {
  Globe,
  Plus,
  Trash2,
  Settings, RefreshCw,
  Search,
  CheckCircle2, X,
  Edit,
  ArrowRight
} from 'lucide-react';
import Link from 'next/link';
import type { DomainItem, DnsRecord, User as PortalUser } from '@/lib/db';
import { addMonthsToDate } from '@/lib/billing-cycle';

export default function AdminDomainsPage() {
  const [domains, setDomains] = useState<DomainItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterClient, setFilterClient] = useState('all');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedDomainForDns, setSelectedDomainForDns] = useState<DomainItem | null>(null);
  const [selectedDomainForNs, setSelectedDomainForNs] = useState<DomainItem | null>(null);
  const [selectedDomainForEdit, setSelectedDomainForEdit] = useState<DomainItem | null>(null);

  // Add Domain Form
  const [newDomain, setNewDomain] = useState('');
  const [targetClient, setTargetClient] = useState('');
  const [clients, setClients] = useState<PortalUser[]>([]);
  const [cloudflareZones, setCloudflareZones] = useState<string[]>([]);
  const [regDate, setRegDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [expDate, setExpDate] = useState(() => addMonthsToDate(new Date().toISOString().split('T')[0], 12));
  const [whoisProtected, setWhoisProtected] = useState(false);
  const [autoRenewActive, setAutoRenewActive] = useState(false);
  const [nsPrimary, setNsPrimary] = useState('');
  const [nsSecondary, setNsSecondary] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // DNS Form in Modal
  const [recType, setRecType] = useState<DnsRecord['type']>('A');
  const [recName, setRecName] = useState('');
  const [recValue, setRecValue] = useState('');
  const [recTtl, setRecTtl] = useState(3600);
  const [recPriority, setRecPriority] = useState<number | ''>('');
  const [dnsSubmitting, setDnsSubmitting] = useState(false);

  // NS Edit Form
  const [ns1Input, setNs1Input] = useState('');
  const [ns2Input, setNs2Input] = useState('');
  const [nsSubmitting, setNsSubmitting] = useState(false);

  const fetchDomains = async () => {
    try {
      const res = await fetch('/api/domains');
      const data = await res.json();
      if (data.success) {
        setDomains(data.domains || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDomains();
    const load = (url: string) => fetch(url).then((r) => r.json()).catch(() => ({}));
    load('/api/users').then((d) => setClients((d.users || []).filter((u: PortalUser) => u.role === 'client')));
    load('/api/nexdeploy/cloudflare').then((d) => setCloudflareZones((d.zones || []).map((z: { name: string }) => z.name)));
  }, []);

  const reportFailure = async (res: Response) => alert((await res.json().catch(() => ({}))).error || 'The change could not be saved.');

  const showNotification = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4000);
  };

  // Add domain
  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDomain.trim()) return;

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/domains', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          domain: newDomain.trim(),
          userId: targetClient,
          registrationDate: regDate,
          expiryDate: expDate,
          whoisPrivacy: whoisProtected,
          autoRenew: autoRenewActive,
          nameservers: [nsPrimary.trim(), nsSecondary.trim()].filter(Boolean),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setShowAddModal(false);
        setNewDomain('');
        fetchDomains();
        showNotification(`Domain ${data.domain.domain} recorded for ${data.domain.userName}.`);
      } else {
        alert(data.error || 'Failed to add domain');
      }
    } catch {
      alert('Network error adding domain');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Domain
  const handleDeleteDomain = async (domainId: string, domainName: string) => {
    if (!confirm(`Are you sure you want to permanently delete domain "${domainName}"? Client will no longer see it.`)) return;
    try {
      const res = await fetch(`/api/domains/${domainId}`, { method: 'DELETE' });
      if (res.ok) {
        fetchDomains();
        showNotification(`Domain ${domainName} deleted.`);
      } else await reportFailure(res);
    } catch (err) {
      console.error(err);
    }
  };

  // Add DNS Record
  const handleAddDnsRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDomainForDns || !recName || !recValue) return;

    setDnsSubmitting(true);
    try {
      const res = await fetch(`/api/domains/${selectedDomainForDns.id}/dns`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: recType,
          name: recName.trim(),
          value: recValue.trim(),
          ttl: recTtl,
          priority: recType === 'MX' ? recPriority : undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSelectedDomainForDns(data.domain);
        fetchDomains();
        setRecName('');
        setRecValue('');
        setRecPriority('');
        showNotification(`DNS Record (${recType}) added.`);
      } else alert(data.error || 'The record could not be added.');
    } catch (err) {
      console.error(err);
    } finally {
      setDnsSubmitting(false);
    }
  };

  // Delete DNS Record
  const handleDeleteDnsRecord = async (recordId: string) => {
    if (!selectedDomainForDns) return;
    try {
      const res = await fetch(`/api/domains/${selectedDomainForDns.id}/dns?recordId=${recordId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSelectedDomainForDns(data.domain);
        fetchDomains();
        showNotification('DNS record removed.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Update Nameservers
  const handleUpdateNameservers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDomainForNs || !ns1Input || !ns2Input) return;

    setNsSubmitting(true);
    try {
      const res = await fetch(`/api/domains/${selectedDomainForNs.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nameservers: [ns1Input.trim(), ns2Input.trim()] }),
      });
      if (res.ok) {
        setSelectedDomainForNs(null);
        fetchDomains();
        showNotification('Nameservers updated.');
      } else await reportFailure(res);
    } catch (err) {
      console.error(err);
    } finally {
      setNsSubmitting(false);
    }
  };

  // Update Domain Settings (Client reassign, Expiry date, Status)
  const handleUpdateDomainSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDomainForEdit) return;

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/domains/${selectedDomainForEdit.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: selectedDomainForEdit.userId,
          status: selectedDomainForEdit.status,
          expiryDate: selectedDomainForEdit.expiryDate,
          autoRenew: selectedDomainForEdit.autoRenew,
          whoisPrivacy: selectedDomainForEdit.whoisPrivacy,
        }),
      });
      if (res.ok) {
        setSelectedDomainForEdit(null);
        fetchDomains();
        showNotification('Domain configuration updated.');
      } else await reportFailure(res);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Filtered domains
  const filteredDomains = domains.filter((d) => {
    const matchesSearch =
      d.domain.toLowerCase().includes(search.toLowerCase()) ||
      d.userName.toLowerCase().includes(search.toLowerCase());
    const matchesClient = filterClient === 'all' || d.userName.toLowerCase().includes(filterClient.toLowerCase());
    return matchesSearch && matchesClient;
  });

  const uniqueClients = Array.from(new Set(domains.map((d) => d.userName).filter(Boolean)));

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
            <Globe className="w-3.5 h-3.5" />
            <span>DOMAIN REGISTER</span>
          </div>
          <h1 className="font-display font-black text-2xl sm:text-3xl text-ink uppercase tracking-tight">
            Domains
          </h1>
          <p className="font-body text-xs text-ink-muted mt-0.5">
            A register of domains bought at your registrar: who they belong to and when they expire. Changes here are not sent to the registrar. Edit live DNS records on the{' '}
            <Link href="/admin/cloudflare" className="text-crimson underline">Cloudflare page</Link>.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchDomains}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>Record a Domain</span>
          </button>
        </div>
      </div>

      {/* STATS STRIP */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 font-mono text-xs">
        <div className="card-clean p-4 bg-white border border-hairline rounded-xl shadow-xs">
          <span className="text-ink-muted uppercase block text-[10px]">Total Managed Domains</span>
          <div className="font-display font-bold text-2xl text-ink mt-0.5">{domains.length}</div>
          <span className="text-[10px] text-ink-muted">All records</span>
        </div>

        <div className="card-clean p-4 bg-white border border-hairline rounded-xl shadow-xs">
          <span className="text-ink-muted uppercase block text-[10px]">Active Clients</span>
          <div className="font-display font-bold text-2xl text-ink mt-0.5">{uniqueClients.length}</div>
          <span className="text-[10px] text-emerald-700 font-semibold">Allocated Portfolio</span>
        </div>

        <div className="card-clean p-4 bg-white border border-hairline rounded-xl shadow-xs">
          <span className="text-ink-muted uppercase block text-[10px]">WHOIS Privacy</span>
          <div className="font-display font-bold text-2xl text-emerald-700 mt-0.5">
            {domains.filter((d) => d.whoisPrivacy).length}
          </div>
          <span className="text-[10px] text-ink-muted">As recorded</span>
        </div>

        <div className="card-clean p-4 bg-white border border-hairline rounded-xl shadow-xs">
          <span className="text-ink-muted uppercase block text-[10px]">DNS Zone Records</span>
          <div className="font-display font-bold text-2xl text-crimson mt-0.5">
            {domains.reduce((sum, d) => sum + (d.dnsRecords?.length || 0), 0)}
          </div>
          <span className="text-[10px] text-ink-muted">A, CNAME, MX, TXT Records</span>
        </div>
      </div>

      {/* SEARCH & FILTERS */}
      <div className="card-clean p-3.5 bg-white border border-hairline rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs shadow-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search domain name or client..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterClient}
            onChange={(e) => setFilterClient(e.target.value)}
            className="px-3 py-1.5 rounded-lg bg-neutral-surface border border-hairline text-ink font-semibold focus:border-crimson focus:outline-none"
          >
            <option value="all">All Allocated Clients ({uniqueClients.length})</option>
            {uniqueClients.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* DOMAINS LIST TABLE */}
      <div className="card-clean bg-white border border-hairline rounded-2xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-hairline flex items-center justify-between">
          <h2 className="font-display font-bold text-base text-ink">Admin Managed Domains Inventory</h2>
          <span className="font-mono text-xs text-ink-muted">
            {filteredDomains.length} Domains Listed
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs font-mono text-ink-muted">
            Loading managed domains...
          </div>
        ) : filteredDomains.length === 0 ? (
          <div className="py-12 text-center space-y-2 font-mono text-xs text-ink-muted">
            <p>No domains found matching criteria.</p>
            <button
              onClick={() => setShowAddModal(true)}
              className="text-crimson font-bold hover:underline"
            >
              Record a domain &rarr;
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left font-mono text-xs">
              <thead>
                <tr className="bg-neutral-surface border-b border-hairline text-ink-muted uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Domain Name</th>
                  <th className="py-3 px-4">Allocated Client</th>
                  <th className="py-3 px-4">Registration</th>
                  <th className="py-3 px-4">Expiry Date</th>
                  <th className="py-3 px-4">DNS Records</th>
                  <th className="py-3 px-4">Status &amp; Security</th>
                  <th className="py-3 px-4 text-right">Admin Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {filteredDomains.map((d) => (
                  <tr key={d.id} className="hover:bg-neutral-surface/50 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-display font-black text-base text-ink tracking-tight">
                        {d.domain}
                      </div>
                      <span className="text-[10px] text-ink-muted">
                        NS: {(d.nameservers || []).join(', ')}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-body">
                      <strong className="text-ink font-semibold">{d.userName}</strong>
                      <span className="block text-[10px] text-ink-muted font-mono">
                        User ID: {d.userId}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-ink-muted">{d.registrationDate}</td>
                    <td className="py-3.5 px-4 font-bold text-crimson">{d.expiryDate}</td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded bg-neutral-surface border border-hairline font-bold text-ink text-[11px]">
                        {d.dnsRecords?.length || 0} Records
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="space-y-1">
                        <span className="inline-block px-2 py-0.2 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold uppercase">
                          {d.status}
                        </span>
                        {d.whoisPrivacy && (
                          <span className="block text-[10px] text-emerald-700 font-semibold">
                            WHOIS privacy
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedDomainForDns(d)}
                          className="btn-primary text-xs py-1 px-2.5 flex items-center gap-1 shadow-xs"
                          title="DNS notes"
                        >
                          <Settings className="w-3 h-3" />
                          <span>DNS</span>
                        </button>

                        <button
                          onClick={() => {
                            setSelectedDomainForNs(d);
                            setNs1Input(d.nameservers?.[0] || '');
                            setNs2Input(d.nameservers?.[1] || '');
                          }}
                          className="btn-secondary text-xs py-1 px-2.5"
                          title="Record the nameservers"
                        >
                          NS
                        </button>

                        <button
                          onClick={() => setSelectedDomainForEdit(d)}
                          className="p-1.5 rounded-lg border border-hairline text-ink-muted hover:text-ink hover:bg-neutral-surface"
                          title="Edit Domain Properties & Reassign"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>

                        <button
                          onClick={() => handleDeleteDomain(d.id, d.domain)}
                          className="p-1.5 rounded-lg border border-hairline text-rose-600 hover:text-rose-800 hover:bg-rose-50"
                          title="Delete Domain"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* MODAL 1: ALLOCATE DOMAIN TO CLIENT */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleAddDomain}
            className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl max-w-lg w-full space-y-5 shadow-2xl my-8 font-mono text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-hairline">
              <div>
                <span className="text-[11px] font-mono font-bold text-crimson uppercase">DOMAIN REGISTER</span>
                <h3 className="font-display font-bold text-xl text-ink">Record a Domain</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded bg-neutral-surface border border-hairline text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="block text-ink font-semibold mb-1">Domain Name *</label>
                <input
                  type="text"
                  required
                  value={newDomain}
                  onChange={(e) => setNewDomain(e.target.value)}
                  placeholder="e.g. startupgrowth.in or payindic.com"
                  className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink font-bold focus:border-crimson focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-ink font-semibold mb-1">Customer</label>
                <select
                  value={targetClient}
                  onChange={(e) => setTargetClient(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink font-semibold focus:border-crimson focus:outline-none"
                >
                  <option value="">No customer (own domain)</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.email})</option>
                  ))}
                </select>
                <span className="text-[10px] text-ink-muted mt-1 block">
                  The customer sees this domain under Domains in the dashboard.
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-ink font-semibold mb-1">Registration Date</label>
                  <input
                    type="date"
                    value={regDate}
                    onChange={(e) => setRegDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={expDate}
                    onChange={(e) => setExpDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink font-bold focus:border-crimson focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-ink font-semibold mb-1">Primary NS</label>
                  <input
                    type="text"
                    value={nsPrimary}
                    onChange={(e) => setNsPrimary(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Secondary NS</label>
                  <input
                    type="text"
                    value={nsSecondary}
                    onChange={(e) => setNsSecondary(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-1.5 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={whoisProtected}
                    onChange={(e) => setWhoisProtected(e.target.checked)}
                    className="rounded text-crimson"
                  />
                  <span>WHOIS privacy is on at the registrar</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoRenewActive}
                    onChange={(e) => setAutoRenewActive(e.target.checked)}
                    className="rounded text-crimson"
                  />
                  <span>Auto-renew is on at the registrar</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-hairline">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="btn-secondary text-xs py-2 px-3"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary text-xs py-2 px-5 flex items-center gap-1.5 shadow-sm"
              >
                <span>{isSubmitting ? 'Saving...' : 'Save Domain'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2: AUTHORITATIVE DNS ZONE EDITOR */}
      {selectedDomainForDns && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto space-y-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-hairline">
              <div>
                <span className="text-[11px] font-mono font-bold text-crimson uppercase tracking-wider">
                  DNS NOTES
                </span>
                <h2 className="font-display font-black text-2xl text-ink">
                  {selectedDomainForDns.domain}
                </h2>
                <span className="text-xs font-mono text-ink-muted">
                  Client: <strong>{selectedDomainForDns.userName}</strong>
                </span>
              </div>
              <button
                onClick={() => setSelectedDomainForDns(null)}
                className="p-1.5 rounded-lg bg-neutral-surface border border-hairline text-ink hover:text-crimson"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {cloudflareZones.includes(selectedDomainForDns.domain) ? (
              <p className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-ink">
                This domain is connected to Cloudflare. Change its live records on the{' '}
                <Link href="/admin/cloudflare" className="text-crimson underline font-bold">Cloudflare page</Link>.
              </p>
            ) : (
              <p className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                These records are notes and do not change live DNS. Make the change at the DNS provider, or connect the domain on the{' '}
                <Link href="/admin/cloudflare" className="underline font-bold">Cloudflare page</Link> to edit live records from here.
              </p>
            )}

            {/* ADD RECORD FORM */}
            <form onSubmit={handleAddDnsRecord} className="p-4 rounded-xl bg-neutral-surface border border-hairline space-y-3 font-mono text-xs">
              <span className="font-bold text-ink block uppercase text-[11px] tracking-wider">
                + Add a record
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] text-ink-muted mb-1 font-semibold">Type</label>
                  <select
                    value={recType}
                    onChange={(e: any) => setRecType(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg bg-white border border-hairline text-ink font-bold focus:border-crimson focus:outline-none"
                  >
                    <option value="A">A</option>
                    <option value="AAAA">AAAA</option>
                    <option value="CNAME">CNAME</option>
                    <option value="MX">MX</option>
                    <option value="TXT">TXT</option>
                    <option value="NS">NS</option>
                  </select>
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[10px] text-ink-muted mb-1 font-semibold">Name / Host</label>
                  <input
                    type="text"
                    required
                    value={recName}
                    onChange={(e) => setRecName(e.target.value)}
                    placeholder="@ or www"
                    className="w-full px-2.5 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-4">
                  <label className="block text-[10px] text-ink-muted mb-1 font-semibold">Points to / Value</label>
                  <input
                    type="text"
                    required
                    value={recValue}
                    onChange={(e) => setRecValue(e.target.value)}
                    placeholder="203.0.113.10 or mail.example.in"
                    className="w-full px-2.5 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-3">
                  <label className="block text-[10px] text-ink-muted mb-1 font-semibold">TTL (Sec)</label>
                  <select
                    value={recTtl}
                    onChange={(e) => setRecTtl(Number(e.target.value))}
                    className="w-full px-2.5 py-2 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                  >
                    <option value={300}>300 (5 min)</option>
                    <option value={3600}>3600 (1 hour)</option>
                    <option value={14400}>14400 (4 hours)</option>
                    <option value={86400}>86400 (1 day)</option>
                  </select>
                </div>
              </div>

              {recType === 'MX' && (
                <div className="max-w-xs">
                  <label className="block text-[10px] text-ink-muted mb-1 font-semibold">Priority (e.g. 10)</label>
                  <input
                    type="number"
                    value={recPriority}
                    onChange={(e) => setRecPriority(Number(e.target.value))}
                    placeholder="10"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-hairline text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
              )}

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={dnsSubmitting}
                  className="btn-primary text-xs py-1.5 px-4 flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{dnsSubmitting ? 'Saving...' : 'Add DNS Record'}</span>
                </button>
              </div>
            </form>

            {/* EXISTING RECORDS TABLE */}
            <div className="space-y-2">
              <span className="font-mono text-xs font-bold text-ink uppercase tracking-wider block">
                Configured Records ({selectedDomainForDns.dnsRecords?.length || 0})
              </span>

              <div className="overflow-x-auto border border-hairline rounded-xl">
                <table className="w-full text-left font-mono text-xs">
                  <thead>
                    <tr className="bg-neutral-surface border-b border-hairline text-ink-muted uppercase text-[10px]">
                      <th className="py-2.5 px-4">Type</th>
                      <th className="py-2.5 px-4">Name</th>
                      <th className="py-2.5 px-4">Value / Target</th>
                      <th className="py-2.5 px-4">TTL</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {(selectedDomainForDns.dnsRecords || []).map((rec) => (
                      <tr key={rec.id} className="hover:bg-neutral-surface/50">
                        <td className="py-2.5 px-4 font-bold text-crimson">{rec.type}</td>
                        <td className="py-2.5 px-4 text-ink">{rec.name}</td>
                        <td className="py-2.5 px-4 text-ink-muted truncate max-w-xs" title={rec.value}>
                          {rec.value} {rec.priority ? `(Priority: ${rec.priority})` : ''}
                        </td>
                        <td className="py-2.5 px-4 text-ink-muted">{rec.ttl}s</td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            onClick={() => handleDeleteDnsRecord(rec.id)}
                            className="text-rose-600 hover:text-rose-800 p-1"
                            title="Delete Record"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 3: CHANGE NAMESERVERS */}
      {selectedDomainForNs && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdateNameservers}
            className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl max-w-md w-full space-y-5 shadow-2xl font-mono text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-hairline">
              <div>
                <span className="text-[11px] font-mono font-bold text-crimson uppercase">NAMESERVERS</span>
                <h3 className="font-display font-bold text-xl text-ink">{selectedDomainForNs.domain}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDomainForNs(null)}
                className="p-1 rounded bg-neutral-surface border border-hairline text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-ink font-semibold mb-1">Primary Nameserver (NS1)</label>
                <input
                  type="text"
                  required
                  value={ns1Input}
                  onChange={(e) => setNs1Input(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-ink font-semibold mb-1">Secondary Nameserver (NS2)</label>
                <input
                  type="text"
                  required
                  value={ns2Input}
                  onChange={(e) => setNs2Input(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedDomainForNs(null)}
                className="btn-secondary text-xs py-2 px-3"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={nsSubmitting}
                className="btn-primary text-xs py-2 px-4"
              >
                {nsSubmitting ? 'Saving...' : 'Update Nameservers'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 4: EDIT DOMAIN SETTINGS & REASSIGN */}
      {selectedDomainForEdit && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleUpdateDomainSettings}
            className="card-clean p-6 sm:p-8 bg-white border border-hairline rounded-2xl max-w-md w-full space-y-4 shadow-2xl font-mono text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-hairline">
              <div>
                <span className="text-[11px] font-mono font-bold text-crimson uppercase">EDIT DOMAIN</span>
                <h3 className="font-display font-bold text-xl text-ink">{selectedDomainForEdit.domain}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDomainForEdit(null)}
                className="p-1 rounded bg-neutral-surface border border-hairline text-ink"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-ink font-semibold mb-1">Reassign Client</label>
                <select
                  value={selectedDomainForEdit.userId}
                  onChange={(e) => setSelectedDomainForEdit({ ...selectedDomainForEdit, userId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                >
                  <option value="">No customer (own domain)</option>
                  {selectedDomainForEdit.userId && !clients.some((c) => c.id === selectedDomainForEdit.userId) && (
                    <option value={selectedDomainForEdit.userId}>{selectedDomainForEdit.userName}</option>
                  )}
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.email})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-ink font-semibold mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={selectedDomainForEdit.expiryDate}
                  onChange={(e) => setSelectedDomainForEdit({ ...selectedDomainForEdit, expiryDate: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink font-bold focus:border-crimson focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-ink font-semibold mb-1">Status</label>
                <select
                  value={selectedDomainForEdit.status}
                  onChange={(e: any) => setSelectedDomainForEdit({ ...selectedDomainForEdit, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-neutral-surface border border-hairline text-ink focus:border-crimson focus:outline-none"
                >
                  <option value="active">Active</option>
                  <option value="pending">Pending</option>
                  <option value="expired">Expired</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>

              <div className="space-y-1 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedDomainForEdit.whoisPrivacy}
                    onChange={(e) => setSelectedDomainForEdit({ ...selectedDomainForEdit, whoisPrivacy: e.target.checked })}
                    className="rounded text-crimson"
                  />
                  <span>WHOIS privacy is on at the registrar</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedDomainForEdit.autoRenew}
                    onChange={(e) => setSelectedDomainForEdit({ ...selectedDomainForEdit, autoRenew: e.target.checked })}
                    className="rounded text-crimson"
                  />
                  <span>Auto-renew is on at the registrar</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-hairline">
              <button
                type="button"
                onClick={() => setSelectedDomainForEdit(null)}
                className="btn-secondary text-xs py-2 px-3"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary text-xs py-2 px-4"
              >
                {isSubmitting ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

