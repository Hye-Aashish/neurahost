'use client';

import React, { useState, useEffect } from 'react';
import {
  Users2,
  Search,
  Plus,
  X, MapPin, MessageSquare, RefreshCw,
  ExternalLink,
  Trash2,
  Send
} from 'lucide-react';
import type { CrmClient } from '@/lib/db';

export default function AdminCrmPage() {
  const [clients, setClients] = useState<CrmClient[]>([]);
  const [search, setSearch] = useState('');
  const [filterStage, setFilterStage] = useState<string>('all');
  const [selectedClient, setSelectedClient] = useState<CrmClient | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteLoading, setNoteLoading] = useState(false);

  // New Client Form State
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newGstin, setNewGstin] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newState, setNewState] = useState('');
  const [newStage, setNewStage] = useState<CrmClient['stage']>('lead');
  const [newDealValue, setNewDealValue] = useState<number>(0);
  const [formError, setFormError] = useState('');
  const [newInitialNote, setNewInitialNote] = useState('');

  const fetchClients = async () => {
    try {
      const res = await fetch('/api/crm/clients');
      const data = await res.json();
      if (data.success) {
        setClients(data.clients);
        if (selectedClient) {
          const updated = data.clients.find((c: CrmClient) => c.id === selectedClient.id);
          if (updated) setSelectedClient(updated);
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  const handleStageChange = async (clientId: string, stage: CrmClient['stage']) => {
    try {
      const res = await fetch(`/api/crm/clients/${clientId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ stage }),
      });
      if (res.ok) {
        fetchClients();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient || !noteText.trim()) return;

    setNoteLoading(true);
    try {
      const res = await fetch(`/api/crm/clients/${selectedClient.id}/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: noteText.trim(),
        }),
      });
      if (res.ok) {
        setNoteText('');
        fetchClients();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setNoteLoading(false);
    }
  };

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newEmail) return;
    setFormError('');

    try {
      const res = await fetch('/api/crm/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          phone: newPhone,
          company: newCompany,
          gstin: newGstin,
          city: newCity,
          state: newState,
          stage: newStage,
          dealValueINR: Number(newDealValue) || 0,
          initialNote: newInitialNote,
        }),
      });
      if (res.ok) {
        setShowAddModal(false);
        setNewName('');
        setNewEmail('');
        setNewPhone('');
        setNewCompany('');
        setNewGstin('');
        setNewInitialNote('');
        fetchClients();
      } else setFormError((await res.json()).error || 'The client could not be added.');
    } catch {
      setFormError('Network error. The client was not added.');
    }
  };

  const handleDeleteClient = async (id: string, name: string) => {
    if (!confirm(`Remove client ${name} from CRM?`)) return;
    try {
      const res = await fetch(`/api/crm/clients/${id}`, { method: 'DELETE' });
      if (res.ok) {
        if (selectedClient?.id === id) setSelectedClient(null);
        fetchClients();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Pipeline calculations
  const totalPipelineValue = clients.reduce((sum, c) => sum + (c.dealValueINR || 0), 0);
  const activeClientsCount = clients.filter((c) => c.stage === 'active' || c.stage === 'vip').length;
  const proposalValue = clients
    .filter((c) => c.stage === 'proposal')
    .reduce((sum, c) => sum + (c.dealValueINR || 0), 0);

  const filteredClients = clients.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      c.phone.toLowerCase().includes(search.toLowerCase()) ||
      c.company.toLowerCase().includes(search.toLowerCase()) ||
      (c.gstin && c.gstin.toLowerCase().includes(search.toLowerCase())) ||
      c.city.toLowerCase().includes(search.toLowerCase());

    const matchesStage = filterStage === 'all' || c.stage === filterStage;
    return matchesSearch && matchesStage;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1">
            Enterprise Client Relations &amp; Sales Pipeline
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink tracking-tight">
            Client CRM &amp; Accounts Management
          </h1>
          <p className="font-body text-xs sm:text-sm text-ink-muted mt-0.5">
            Track business customer lifecycles, deal stages, B2B tax details, and engineer interaction logs.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchClients}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh CRM</span>
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add Client / Lead</span>
          </button>
        </div>
      </div>

      {/* 4 TOP PIPELINE KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-clean p-5 bg-white border border-hairline rounded-xl">
          <span className="font-mono text-xs text-ink-muted uppercase block mb-1">
            Total Pipeline Value
          </span>
          <div className="font-display font-bold text-2xl text-ink">
            ₹{totalPipelineValue.toLocaleString('en-IN')}
          </div>
          <span className="font-mono text-[11px] text-emerald-700 font-semibold mt-1 block">
            {clients.length} records
          </span>
        </div>

        <div className="card-clean p-5 bg-white border border-hairline rounded-xl">
          <span className="font-mono text-xs text-ink-muted uppercase block mb-1">
            Qualified Proposals
          </span>
          <div className="font-display font-bold text-2xl text-crimson">
            ₹{proposalValue.toLocaleString('en-IN')}
          </div>
          <span className="font-mono text-[11px] text-ink-muted mt-1 block">
            In active pricing review
          </span>
        </div>

        <div className="card-clean p-5 bg-white border border-hairline rounded-xl">
          <span className="font-mono text-xs text-ink-muted uppercase block mb-1">
            Active &amp; VIP Clients
          </span>
          <div className="font-display font-bold text-2xl text-ink">
            {activeClientsCount}
          </div>
          <span className="font-mono text-[11px] text-emerald-700 font-semibold mt-1 block">
            Recurring monthly billings
          </span>
        </div>

        <div className="card-clean p-5 bg-white border border-hairline rounded-xl">
          <span className="font-mono text-xs text-ink-muted uppercase block mb-1">
            Average Deal Size
          </span>
          <div className="font-display font-bold text-2xl text-ink">
            ₹
            {clients.length > 0
              ? Math.round(totalPipelineValue / clients.length).toLocaleString('en-IN')
              : '0'}
          </div>
          <span className="font-mono text-[11px] text-ink-muted mt-1 block">
            Annual infrastructure contract
          </span>
        </div>
      </div>

      {/* SEARCH & STAGE FILTERS */}
      <div className="card-clean p-4 bg-white border border-hairline rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-ink-muted absolute left-3 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by client name, email, phone, company, or GSTIN..."
            className="w-full h-10 pl-9 pr-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: 'All Accounts' },
            { id: 'vip', label: 'Enterprise VIP' },
            { id: 'active', label: 'Active Clients' },
            { id: 'proposal', label: 'Proposals' },
            { id: 'contacted', label: 'Contacted' },
            { id: 'lead', label: 'New Leads' },
            { id: 'inactive', label: 'Inactive' },
          ].map((st) => (
            <button
              key={st.id}
              onClick={() => setFilterStage(st.id)}
              className={`px-3 py-1.5 rounded-md font-mono text-xs whitespace-nowrap transition-colors ${
                filterStage === st.id
                  ? 'bg-crimson text-white font-semibold shadow-xs'
                  : 'bg-neutral-surface text-ink-muted hover:text-ink border border-hairline'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* CRM CLIENTS TABLE */}
      <div className="card-clean bg-white border border-hairline rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-neutral-surface border-b border-hairline font-mono text-[11px] text-ink-muted uppercase">
              <tr>
                <th className="py-3.5 px-4">Client / Brand</th>
                <th className="py-3.5 px-4">Organization &amp; GSTIN</th>
                <th className="py-3.5 px-4">Contact</th>
                <th className="py-3.5 px-4">Deal Value (INR)</th>
                <th className="py-3.5 px-4">Pipeline Stage</th>
                <th className="py-3.5 px-4">Assigned Engineer</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-ink-muted font-mono">
                    No CRM records found matching your search.
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => (
                  <tr key={client.id} className="hover:bg-neutral-surface/60 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-ink text-sm flex items-center gap-1.5">
                        <span>{client.name}</span>
                        {client.stage === 'vip' && (
                          <span className="p-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-mono font-bold" title="VIP Account">
                            ★ VIP
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-ink-muted flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-crimson" />
                        <span>{[client.city, client.state].filter(Boolean).join(', ') || 'No location'}</span>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-medium text-ink">{client.company}</div>
                      {client.gstin ? (
                        <span className="font-mono text-[10px] text-crimson bg-crimson-tint/50 px-1.5 py-0.2 rounded mt-0.5 inline-block">
                          GSTIN: {client.gstin}
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-ink-muted">Unregistered</span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px]">
                      <div className="text-ink">{client.email}</div>
                      <div className="text-ink-muted">{client.phone}</div>
                    </td>

                    <td className="py-3.5 px-4 font-mono">
                      <div className="font-bold text-ink">
                        ₹{client.dealValueINR.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[10px] text-ink-muted">
                        Spend: ₹{client.totalSpendINR.toLocaleString('en-IN')}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <select
                        value={client.stage}
                        onChange={(e) => handleStageChange(client.id, e.target.value as any)}
                        className={`text-[11px] font-mono font-bold uppercase px-2 py-1 rounded border ${
                          client.stage === 'vip'
                            ? 'bg-amber-50 text-amber-800 border-amber-300'
                            : client.stage === 'active'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            : client.stage === 'proposal'
                            ? 'bg-blue-50 text-blue-800 border-blue-300'
                            : 'bg-neutral-surface text-ink-muted border-hairline'
                        }`}
                      >
                        <option value="lead">New Lead</option>
                        <option value="contacted">Contacted</option>
                        <option value="proposal">Proposal Sent</option>
                        <option value="active">Active Client</option>
                        <option value="vip">Enterprise VIP</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </td>

                    <td className="py-3.5 px-4 font-mono text-[11px] text-ink-muted">
                      {client.assignedRep}
                    </td>

                    <td className="py-3.5 px-4 text-right space-x-1.5">
                      <button
                        onClick={() => setSelectedClient(client)}
                        className="btn-secondary text-[11px] py-1 px-2.5 inline-flex items-center gap-1"
                      >
                        <MessageSquare className="w-3 h-3 text-crimson" />
                        <span>360° Profile</span>
                      </button>

                      <button
                        onClick={() => handleDeleteClient(client.id, client.name)}
                        className="p-1 rounded text-ink-subtle hover:text-rose-600 hover:bg-rose-50"
                        title="Delete Lead"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CLIENT 360° PROFILE & TEAM NOTES DRAWER */}
      {selectedClient && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-2xl w-full border border-hairline shadow-2xl overflow-hidden font-body text-xs max-h-[90vh] flex flex-col">
            {/* DRAWER HEADER */}
            <div className="p-4 bg-neutral-surface border-b border-hairline flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users2 className="w-4 h-4 text-crimson" />
                <span className="font-mono font-bold text-ink text-sm">
                  Client 360°: {selectedClient.name} ({selectedClient.company || selectedClient.email})
                </span>
              </div>
              <button
                onClick={() => setSelectedClient(null)}
                className="p-1 rounded-md text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* DRAWER BODY */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* CONTACT & DIRECT ACTION ROW */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
                <div className="p-3 rounded-lg bg-neutral-surface border border-hairline">
                  <span className="text-[10px] text-ink-muted block uppercase">Phone Number</span>
                  <a
                    href={`https://wa.me/${selectedClient.phone.replace(/[^0-9]/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-crimson hover:underline flex items-center gap-1 mt-0.5"
                  >
                    <span>{selectedClient.phone}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <div className="p-3 rounded-lg bg-neutral-surface border border-hairline">
                  <span className="text-[10px] text-ink-muted block uppercase">Work Email</span>
                  <a
                    href={`mailto:${selectedClient.email}`}
                    className="font-bold text-ink hover:underline truncate block mt-0.5"
                  >
                    {selectedClient.email}
                  </a>
                </div>

                <div className="p-3 rounded-lg bg-neutral-surface border border-hairline">
                  <span className="text-[10px] text-ink-muted block uppercase">Contract Value</span>
                  <div className="font-bold text-ink text-sm mt-0.5">
                    ₹{selectedClient.dealValueINR.toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="p-3 rounded-lg bg-neutral-surface border border-hairline">
                  <span className="text-[10px] text-ink-muted block uppercase">GSTIN Registered</span>
                  <div className="font-bold text-ink truncate mt-0.5">
                    {selectedClient.gstin || 'None (B2C)'}
                  </div>
                </div>
              </div>

              {/* TEAM COLLABORATION NOTES */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-display font-bold text-sm text-ink flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-crimson" />
                    <span>NOC &amp; Account Team Communication Log</span>
                  </h3>
                  <span className="text-xs font-mono text-ink-muted">
                    {selectedClient.notes?.length || 0} Entries
                  </span>
                </div>

                {/* POST NEW NOTE FORM */}
                <form onSubmit={handleAddNote} className="mb-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                      placeholder="Add an internal note, BGP requirement, or call recap..."
                      className="flex-1 h-10 px-3 rounded-md bg-neutral-surface border border-hairline font-body text-xs text-ink focus:border-crimson focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={noteLoading || !noteText.trim()}
                      className="btn-primary text-xs py-2 px-4 flex items-center gap-1"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>{noteLoading ? 'Saving...' : 'Post Note'}</span>
                    </button>
                  </div>
                </form>

                {/* NOTES STREAM */}
                <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                  {(!selectedClient.notes || selectedClient.notes.length === 0) ? (
                    <div className="p-4 text-center rounded-lg bg-neutral-surface text-ink-muted font-mono text-xs">
                      No internal notes recorded yet for this client.
                    </div>
                  ) : (
                    selectedClient.notes.map((note) => (
                      <div
                        key={note.id}
                        className="p-3.5 rounded-lg bg-neutral-surface border border-hairline text-xs font-body"
                      >
                        <div className="flex items-center justify-between font-mono text-[11px] text-ink-muted mb-1">
                          <strong className="text-ink">{note.author}</strong>
                          <span>
                            {new Date(note.timestamp).toLocaleString('en-IN', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </div>
                        <p className="text-ink leading-relaxed">{note.text}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* DRAWER FOOTER */}
            <div className="p-4 bg-neutral-surface border-t border-hairline flex items-center justify-between">
              <span className="text-xs font-mono text-ink-muted">
                Assigned Lead: <strong>{selectedClient.assignedRep}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSelectedClient(null)}
                className="btn-secondary text-xs py-1.5 px-3"
              >
                Close Drawer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD NEW CLIENT / LEAD MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full border border-hairline shadow-2xl overflow-hidden font-body text-xs">
            <div className="p-4 bg-neutral-surface border-b border-hairline flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users2 className="w-4 h-4 text-crimson" />
                <h3 className="font-mono font-bold text-ink">Add New Client or Sales Lead</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-md text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateClient} className="p-6 space-y-4 font-mono">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="e.g. Rohan Deshmukh"
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Work Email *</label>
                  <input
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="rohan@saasforge.in"
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">Company / Organization</label>
                  <input
                    type="text"
                    value={newCompany}
                    onChange={(e) => setNewCompany(e.target.value)}
                    placeholder="SaaSForge Technologies"
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Phone (with WhatsApp)</label>
                  <input
                    type="tel"
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    placeholder="+91 98200 12345"
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">GSTIN (Optional)</label>
                  <input
                    type="text"
                    value={newGstin}
                    onChange={(e) => setNewGstin(e.target.value)}
                    placeholder="27AABCS1234F1Z1"
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Contract / Deal Value (₹)</label>
                  <input
                    type="number"
                    value={newDealValue}
                    onChange={(e) => setNewDealValue(Number(e.target.value))}
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink font-bold focus:border-crimson focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-ink font-semibold mb-1">City and State</label>
                  <div className="flex gap-2">
                    <input type="text" aria-label="City" placeholder="City" value={newCity} onChange={(e) => setNewCity(e.target.value)} className="w-full min-w-0 h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none" />
                    <input type="text" aria-label="State" placeholder="State" value={newState} onChange={(e) => setNewState(e.target.value)} className="w-full min-w-0 h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-ink font-semibold mb-1">Lifecycle Stage</label>
                  <select
                    value={newStage}
                    onChange={(e) => setNewStage(e.target.value as any)}
                    className="w-full h-10 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none font-bold uppercase"
                  >
                    <option value="lead">New Lead</option>
                    <option value="contacted">Contacted</option>
                    <option value="proposal">Proposal Sent</option>
                    <option value="active">Active Client</option>
                    <option value="vip">Enterprise VIP</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-ink font-semibold mb-1">Initial Requirement / Note</label>
                <textarea
                  rows={2}
                  value={newInitialNote}
                  onChange={(e) => setNewInitialNote(e.target.value)}
                  placeholder="e.g. Migration required from DigitalOcean Mumbai, 32GB RAM requirement..."
                  className="w-full p-2.5 rounded-md bg-neutral-surface border border-hairline text-xs text-ink focus:border-crimson focus:outline-none resize-none font-body"
                />
              </div>

              {formError && <p role="alert" className="text-rose-700">{formError}</p>}

              <div className="pt-4 border-t border-hairline flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="btn-secondary text-xs py-2 px-3.5"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary text-xs py-2 px-4">
                  Add to CRM
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

