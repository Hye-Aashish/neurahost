'use client';

import React, { useState, useEffect } from 'react';
import {
  LifeBuoy,
  Send, Search, CheckCircle2,
  Clock,
  AlertTriangle,
  User, RefreshCw,
  Plus,
  Trash2, MessageCircle,
  X, Flame
} from 'lucide-react';
import type { Ticket } from '@/lib/db';

interface Contact {
  email: string;
  name: string;
  company?: string;
  phone?: string;
}

const CANNED_RESPONSES = [
  'Thank you for reporting this. We are looking into it and will update you here.',
  'This has been fixed. Please check from your side and tell us if anything is still wrong.',
  'Please send the exact error message and the time at which it happened.',
  'Your GST invoice is available under Invoices in your dashboard.',
];
export default function AdminTicketsPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyMessage, setReplyMessage] = useState('');
  const [replyLoading, setReplyLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterDept, setFilterDept] = useState<string>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // New Ticket Form State
  const [formData, setFormData] = useState({
    clientSelection: 'existing',
    selectedEmail: '',
    userName: '',
    userEmail: '',
    department: 'Technical NOC' as Ticket['department'],
    priority: 'high' as Ticket['priority'],
    subject: '',
    initialMessage: '',
  });

  const fetchTickets = async () => {
    try {
      const res = await fetch('/api/tickets');
      const data = await res.json();
      if (data.success) {
        setTickets(data.tickets);
        if (!selectedTicketId && data.tickets.length > 0) {
          setSelectedTicketId(data.tickets[0].id);
        } else if (selectedTicketId && !data.tickets.find((t: Ticket) => t.id === selectedTicketId)) {
          setSelectedTicketId(data.tickets[0]?.id || null);
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Portal accounts first: a ticket for an account shows up in that customer's dashboard.
  const fetchContacts = async () => {
    const load = (url: string) => fetch(url).then((r) => r.json()).catch(() => ({}));
    const [users, crm] = await Promise.all([load('/api/users'), load('/api/crm/clients')]);
    const byEmail = new Map<string, Contact>();
    for (const c of [...(crm.clients || []), ...(users.users || []).filter((u: { role: string }) => u.role === 'client')]) {
      const known = byEmail.get(c.email.toLowerCase());
      byEmail.set(c.email.toLowerCase(), { email: c.email, name: c.name, company: c.company, phone: c.phone || known?.phone });
    }
    setContacts(Array.from(byEmail.values()));
  };
  useEffect(() => {
    fetchTickets();
    fetchContacts();
  }, []);

  const triggerToast = (msg: string) => {
    setSuccessToast(msg);
    setTimeout(() => setSuccessToast(null), 4000);
  };

  const selectedTicket = tickets.find((t) => t.id === selectedTicketId);

  const clientPhone = contacts
    .find((c) => c.email.toLowerCase() === selectedTicket?.userEmail.toLowerCase())
    ?.phone?.replace(/[^0-9]/g, '');

  const showError = async (res: Response) => triggerToast((await res.json().catch(() => ({}))).error || 'The request failed.');
  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicketId || !replyMessage.trim()) return;

    setReplyLoading(true);
    try {
      const res = await fetch(`/api/tickets/${selectedTicketId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: replyMessage.trim() }),
      });
      if (res.ok) {
        setReplyMessage('');
        const { emailed, needsEmail } = await res.json();
        triggerToast(
          emailed
            ? 'Reply saved and emailed.'
            : needsEmail
            ? `Reply saved, but no email was sent. This visitor has no account, so write to ${selectedTicket?.userEmail} yourself.`
            : 'Reply saved. The customer sees it in the portal.'
        );
        fetchTickets();
      } else await showError(res);
    } catch (err) {
      console.error(err);
    } finally {
      setReplyLoading(false);
    }
  };

  const handleStatusChange = async (ticketId: string, status: Ticket['status']) => {
    try {
      const res = await fetch(`/api/tickets/${ticketId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        triggerToast(`Ticket ${ticketId} marked as ${status}.`);
        fetchTickets();
      } else await showError(res);
    } catch (err) {
      console.error(err);
    }
  };

  const handlePriorityChange = async (ticketId: string, priority: Ticket['priority']) => {
    try {
      const res = await fetch(`/api/tickets/${ticketId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: selectedTicket?.status || 'open', priority }),
      });
      if (res.ok) {
        triggerToast(`Priority updated to ${priority.toUpperCase()}.`);
        fetchTickets();
      } else await showError(res);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteTicket = async (ticketId: string) => {
    if (!confirm(`Are you sure you want to permanently delete ticket ${ticketId}?`)) return;

    try {
      const res = await fetch(`/api/tickets/${ticketId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        triggerToast(`Ticket ${ticketId} removed.`);
        fetchTickets();
      } else await showError(res);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.subject || !formData.initialMessage) {
      alert('Subject and initial message are required');
      return;
    }

    const existing = formData.clientSelection === 'existing';
    const clientEmail = existing ? formData.selectedEmail : formData.userEmail;
    if (!clientEmail) {
      alert('Choose a customer or enter an email address');
      return;
    }
    setCreateSubmitting(true);
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetEmail: clientEmail,
          targetName: existing ? contacts.find((c) => c.email === clientEmail)?.name : formData.userName,
          subject: formData.subject,
          department: formData.department,
          priority: formData.priority,
          message: formData.initialMessage,
        }),
      });

      const data = await res.json();
      if (data.success && data.ticket) {
        triggerToast(`Ticket ${data.ticket.id} created successfully!`);
        setShowCreateModal(false);
        setFormData({
          clientSelection: 'existing',
          selectedEmail: '',
          userName: '',
          userEmail: '',
          department: 'Technical NOC',
          priority: 'high',
          subject: '',
          initialMessage: '',
        });
        await fetchTickets();
        setSelectedTicketId(data.ticket.id);
      } else triggerToast(data.error || 'The ticket could not be created.');
    } catch (err) {
      console.error(err);
    } finally {
      setCreateSubmitting(false);
    }
  };

  // KPIs
  const totalCount = tickets.length;
  const openCount = tickets.filter((t) => t.status === 'open').length;
  const inProgressCount = tickets.filter((t) => t.status === 'in-progress').length;
  const criticalCount = tickets.filter((t) => t.priority === 'critical' && t.status !== 'closed').length;

  const filteredTickets = tickets.filter((t) => {
    const matchesSearch =
      t.id.toLowerCase().includes(search.toLowerCase()) ||
      t.subject.toLowerCase().includes(search.toLowerCase()) ||
      t.userName.toLowerCase().includes(search.toLowerCase()) ||
      t.userEmail.toLowerCase().includes(search.toLowerCase()) ||
      t.department.toLowerCase().includes(search.toLowerCase());
    const matchesStatus = filterStatus === 'all' || t.status === filterStatus;
    const matchesDept = filterDept === 'all' || t.department === filterDept;
    return matchesSearch && matchesStatus && matchesDept;
  });

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* TOAST ALERT */}
      {successToast && (
        <div className="fixed bottom-6 right-6 z-50 p-4 rounded-xl bg-ink text-white shadow-2xl border border-white/10 flex items-center gap-3 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-mono font-medium">{successToast}</span>
        </div>
      )}

      {/* HEADER & ACTION BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-mono font-semibold text-crimson uppercase tracking-wider mb-1 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-crimson animate-ping" />
            SUPPORT DESK
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink tracking-tight">
            Support Desk &amp; Engineering Tickets
          </h1>
          <p className="font-body text-xs sm:text-sm text-ink-muted mt-0.5">
            Track B2B customer issues, assign priorities, and respond with engineer updates.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <button
            onClick={fetchTickets}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
            title="Refresh tickets"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>

          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary text-xs py-2 px-3.5 flex items-center gap-1.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>+ Raise Support Ticket</span>
          </button>
        </div>
      </div>

      {/* KPI METRIC CARDS */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
        <div className="card-clean p-4 bg-white border border-hairline rounded-xl">
          <div className="flex items-center justify-between text-ink-muted text-xs mb-1">
            <span>TOTAL TICKETS</span>
            <LifeBuoy className="w-4 h-4 text-ink-muted" />
          </div>
          <div className="font-display font-bold text-2xl text-ink">{totalCount}</div>
          <span className="text-[10px] text-ink-muted">Logged Inquiries</span>
        </div>

        <div className="card-clean p-4 bg-white border border-rose-200 rounded-xl bg-rose-50/20">
          <div className="flex items-center justify-between text-rose-600 text-xs mb-1">
            <span className="font-bold">AWAITING REPLY</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="font-display font-bold text-2xl text-rose-600">{openCount}</div>
          <span className="text-[10px] text-rose-600/80 font-bold">Requires Attention</span>
        </div>

        <div className="card-clean p-4 bg-white border border-amber-200 rounded-xl bg-amber-50/20">
          <div className="flex items-center justify-between text-amber-700 text-xs mb-1">
            <span className="font-bold">IN PROGRESS</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-display font-bold text-2xl text-amber-700">{inProgressCount}</div>
          <span className="text-[10px] text-amber-700/80">Engineer Assigned</span>
        </div>

        <div className="card-clean p-4 bg-white border border-hairline rounded-xl">
          <div className="flex items-center justify-between text-crimson text-xs mb-1">
            <span className="font-bold">CRITICAL PRIORITY</span>
            <Flame className="w-4 h-4 text-crimson" />
          </div>
          <div className="font-display font-bold text-2xl text-crimson">{criticalCount}</div>
          <span className="text-[10px] text-crimson/80">Not closed yet</span>
        </div>
      </div>

      {/* SPLIT SCREEN SUPPORT WORKBENCH */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* TICKET LIST COLUMN (5 Cols) */}
        <div className="lg:col-span-5 space-y-3">
          {/* SEARCH & FILTERS */}
          <div className="card-clean p-3.5 bg-white border border-hairline rounded-xl space-y-3 shadow-xs">
            <div className="relative">
              <Search className="w-4 h-4 text-ink-muted absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ticket, client, subject or email..."
                className="w-full h-9 pl-9 pr-3 rounded-md bg-neutral-surface border border-hairline font-mono text-xs text-ink focus:border-crimson focus:outline-none"
              />
            </div>

            {/* STATUS FILTER PILLS */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 scrollbar-none">
              {['all', 'open', 'in-progress', 'resolved', 'closed'].map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`px-2.5 py-1 rounded font-mono text-[11px] capitalize whitespace-nowrap transition-colors ${
                    filterStatus === st
                      ? 'bg-crimson text-white font-bold shadow-xs'
                      : 'bg-neutral-surface text-ink-muted hover:text-ink border border-hairline'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {/* DEPARTMENT FILTER */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-hairline text-xs font-mono text-ink-muted">
              <span>Department:</span>
              <select
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="text-[11px] font-mono px-2 py-1 rounded bg-neutral-surface border border-hairline text-ink focus:outline-none focus:border-crimson"
              >
                <option value="all">All Departments</option>
                <option value="Technical NOC">Technical NOC</option>
                <option value="Billing & GST">Billing &amp; GST</option>
                <option value="Site Migration">Site Migration</option>
                <option value="Sales">Sales</option>
              </select>
            </div>
          </div>

          {/* LIST OF TICKETS */}
          <div className="space-y-2 max-h-[620px] overflow-y-auto pr-0.5">
            {loading ? (
              <div className="p-8 text-center font-mono text-xs text-ink-muted card-clean bg-white rounded-xl border border-hairline">
                <RefreshCw className="w-4 h-4 animate-spin text-crimson mx-auto mb-2" />
                Loading support tickets...
              </div>
            ) : filteredTickets.length === 0 ? (
              <div className="p-8 text-center font-mono text-xs text-ink-muted card-clean bg-white rounded-xl border border-hairline">
                No tickets matching current filters.
              </div>
            ) : (
              filteredTickets.map((tck) => {
                const isSelected = tck.id === selectedTicketId;

                return (
                  <div
                    key={tck.id}
                    onClick={() => setSelectedTicketId(tck.id)}
                    className={`card-clean p-4 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-white border-crimson shadow-card ring-1 ring-crimson/20'
                        : 'bg-white border-hairline hover:border-ink/20'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5 font-mono text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-ink">{tck.id}</span>
                        <span className="text-[10px] text-ink-muted px-1.5 py-0.2 bg-neutral-surface rounded border border-hairline">
                          {tck.department.replace('Technical ', '')}
                        </span>
                      </div>
                      <span
                        className={`px-1.5 py-0.5 rounded uppercase font-bold text-[10px] ${
                          tck.priority === 'critical'
                            ? 'bg-rose-50 text-rose-600 border border-rose-200'
                            : tck.priority === 'high'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-neutral-surface text-ink-muted border border-hairline'
                        }`}
                      >
                        {tck.priority}
                      </span>
                    </div>

                    <h3 className="text-xs font-semibold text-ink line-clamp-1 mb-1">{tck.subject}</h3>

                    <div className="flex items-center justify-between text-[11px] font-mono text-ink-muted">
                      <span className="truncate max-w-[170px]">{tck.userName}</span>
                      <span
                        className={`capitalize font-bold text-[10px] px-1.5 py-0.5 rounded ${
                          tck.status === 'resolved'
                            ? 'text-emerald-700 bg-emerald-50'
                            : tck.status === 'in-progress'
                            ? 'text-amber-700 bg-amber-50'
                            : tck.status === 'closed'
                            ? 'text-neutral-500 bg-neutral-100'
                            : 'text-rose-600 bg-rose-50'
                        }`}
                      >
                        ● {tck.status}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ACTIVE TICKET THREAD WORKBENCH (7 Cols) */}
        <div className="lg:col-span-7 card-clean bg-white border border-hairline rounded-xl overflow-hidden shadow-xs flex flex-col min-h-[640px]">
          {selectedTicket ? (
            <>
              {/* TICKET TOP HEADER WITH ACTIONS */}
              <div className="p-5 border-b border-hairline bg-neutral-surface/50 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-crimson bg-crimson-tint px-2.5 py-1 rounded">
                      {selectedTicket.id}
                    </span>
                    <span className="font-mono text-xs text-ink font-semibold">
                      {selectedTicket.department}
                    </span>
                  </div>

                  {/* STATUS & PRIORITY DROPDOWNS + DELETE */}
                  <div className="flex items-center gap-2">
                    <select
                      value={selectedTicket.priority}
                      onChange={(e) =>
                        handlePriorityChange(selectedTicket.id, e.target.value as any)
                      }
                      className="text-[11px] font-mono px-2 py-1 rounded bg-white border border-hairline text-ink focus:outline-none focus:border-crimson"
                    >
                      <option value="critical">CRITICAL</option>
                      <option value="high">HIGH</option>
                      <option value="medium">MEDIUM</option>
                      <option value="low">LOW</option>
                    </select>

                    <select
                      value={selectedTicket.status}
                      onChange={(e) =>
                        handleStatusChange(selectedTicket.id, e.target.value as any)
                      }
                      className="text-[11px] font-mono px-2 py-1 rounded bg-white border border-hairline text-ink focus:outline-none focus:border-crimson font-bold"
                    >
                      <option value="open">Status: OPEN</option>
                      <option value="in-progress">Status: IN-PROGRESS</option>
                      <option value="resolved">Status: RESOLVED</option>
                      <option value="closed">Status: CLOSED</option>
                    </select>

                    <button
                      onClick={() => handleDeleteTicket(selectedTicket.id)}
                      className="p-1.5 rounded text-ink-muted hover:text-rose-600 hover:bg-rose-50 border border-hairline"
                      title="Delete Ticket"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div>
                  <h2 className="font-display font-bold text-base text-ink leading-snug">
                    {selectedTicket.subject}
                  </h2>
                  <div className="flex flex-wrap items-center justify-between gap-2 mt-2 pt-2 border-t border-hairline text-xs font-mono text-ink-muted">
                    <div className="flex items-center gap-2">
                      <User className="w-3.5 h-3.5 text-crimson" />
                      <strong className="text-ink">{selectedTicket.userName}</strong>
                      <span>({selectedTicket.userEmail})</span>
                    </div>

                    {/* WHATSAPP CLIENT QUICK ACTION */}
                    {clientPhone && <a
                      href={`https://wa.me/${clientPhone}?text=${encodeURIComponent(
                        `Hi ${selectedTicket.userName}, regarding your NeuraHost support ticket [${selectedTicket.id}: ${selectedTicket.subject}]: `
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 text-[11px] font-mono font-bold transition-colors"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp Client</span>
                    </a>}
                  </div>
                </div>
              </div>

              {/* MESSAGES THREAD */}
              <div className="p-5 flex-1 overflow-y-auto space-y-4 max-h-[360px] bg-white">
                {selectedTicket.messages.map((msg) => {
                  const isAdmin = msg.sender === 'admin';

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isAdmin ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-2 mb-1 text-[11px] font-mono text-ink-muted">
                        <span className={`font-bold ${isAdmin ? 'text-crimson' : 'text-ink'}`}>
                          {msg.senderName}
                        </span>
                        <span>·</span>
                        <span>
                          {new Date(msg.timestamp).toLocaleString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>

                      <div
                        className={`p-4 rounded-xl text-xs font-body leading-relaxed max-w-[85%] ${
                          isAdmin
                            ? 'bg-crimson text-white rounded-tr-none shadow-xs'
                            : 'bg-neutral-surface border border-hairline text-ink rounded-tl-none'
                        }`}
                      >
                        {msg.message}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* FAST CANNED RESPONSES */}
              <div className="px-4 py-2 bg-neutral-surface/60 border-t border-hairline overflow-x-auto whitespace-nowrap scrollbar-none flex items-center gap-2 text-[11px] font-mono">
                <span className="text-ink-muted shrink-0 text-[10px] uppercase font-bold">Quick Templates:</span>
                {CANNED_RESPONSES.map((txt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setReplyMessage(txt)}
                    className="px-2.5 py-1 rounded-md bg-white border border-hairline text-ink hover:border-crimson hover:text-crimson transition-colors shrink-0"
                  >
                    {txt.slice(0, 32)}...
                  </button>
                ))}
              </div>

              {/* REPLY FORM */}
              <form
                onSubmit={handleSendReply}
                className="p-4 border-t border-hairline bg-neutral-surface"
              >
                <div className="flex gap-2">
                  <textarea
                    rows={2}
                    value={replyMessage}
                    onChange={(e) => setReplyMessage(e.target.value)}
                    placeholder="Type official NOC response or routing resolution..."
                    className="flex-1 p-3 rounded-lg bg-white border border-hairline text-xs font-body text-ink focus:border-crimson focus:outline-none resize-none"
                  />
                  <button
                    type="submit"
                    disabled={replyLoading || !replyMessage.trim()}
                    className="btn-primary text-xs py-2 px-4 self-end flex items-center gap-1.5 shadow-xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{replyLoading ? 'Sending...' : 'Send Reply'}</span>
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-ink-muted font-mono text-xs">
              <LifeBuoy className="w-8 h-8 text-ink-muted/40 mb-3" />
              <p>Select a support ticket from the left panel to inspect thread and reply.</p>
            </div>
          )}
        </div>
      </div>

      {/* CREATE NEW SUPPORT TICKET MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs animate-in fade-in">
          <div className="card-clean bg-white border border-hairline rounded-2xl w-full max-w-xl p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-hairline">
              <div className="flex items-center gap-2">
                <LifeBuoy className="w-5 h-5 text-crimson" />
                <h2 className="font-display font-bold text-lg text-ink">
                  Raise Support Ticket on Behalf of Client
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-md text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-4 font-mono text-xs">
              {/* CLIENT SELECTION */}
              <div>
                <label className="block text-ink font-semibold mb-1">Target Client *</label>
                <div className="grid grid-cols-2 gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, clientSelection: 'existing' }))}
                    className={`py-1.5 px-3 rounded border text-center transition-colors ${
                      formData.clientSelection === 'existing'
                        ? 'bg-crimson text-white font-bold border-crimson'
                        : 'bg-neutral-surface text-ink-muted border-hairline'
                    }`}
                  >
                    Known Customer
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormData((prev) => ({ ...prev, clientSelection: 'custom' }))}
                    className={`py-1.5 px-3 rounded border text-center transition-colors ${
                      formData.clientSelection === 'custom'
                        ? 'bg-crimson text-white font-bold border-crimson'
                        : 'bg-neutral-surface text-ink-muted border-hairline'
                    }`}
                  >
                    Someone Else
                  </button>
                </div>

                {formData.clientSelection === 'existing' ? (
                  <select
                    value={formData.selectedEmail}
                    onChange={(e) => setFormData((prev) => ({ ...prev, selectedEmail: e.target.value }))}
                    className="w-full h-9 px-3 rounded bg-neutral-surface border border-hairline text-ink focus:outline-none focus:border-crimson"
                    required
                  >
                    <option value="">Choose a customer ({contacts.length})</option>
                    {contacts.map((c) => (
                      <option key={c.email} value={c.email}>
                        {c.name} ({c.email})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Client Full Name *"
                      required
                      value={formData.userName}
                      onChange={(e) => setFormData((prev) => ({ ...prev, userName: e.target.value }))}
                      className="h-9 px-3 rounded bg-neutral-surface border border-hairline text-ink focus:outline-none focus:border-crimson"
                    />
                    <input
                      type="email"
                      placeholder="Client Email *"
                      required
                      value={formData.userEmail}
                      onChange={(e) => setFormData((prev) => ({ ...prev, userEmail: e.target.value }))}
                      className="h-9 px-3 rounded bg-neutral-surface border border-hairline text-ink focus:outline-none focus:border-crimson"
                    />
                  </div>
                )}
              </div>

              {/* DEPARTMENT & PRIORITY */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-ink font-semibold mb-1">Department</label>
                  <select
                    value={formData.department}
                    onChange={(e) => setFormData((prev) => ({ ...prev, department: e.target.value as any }))}
                    className="w-full h-9 px-3 rounded bg-neutral-surface border border-hairline text-ink focus:outline-none focus:border-crimson"
                  >
                    <option value="Technical NOC">Technical NOC</option>
                    <option value="Billing & GST">Billing &amp; GST</option>
                    <option value="Site Migration">Site Migration</option>
                    <option value="Sales">Sales</option>
                  </select>
                </div>

                <div>
                  <label className="block text-ink font-semibold mb-1">Priority</label>
                  <select
                    value={formData.priority}
                    onChange={(e) => setFormData((prev) => ({ ...prev, priority: e.target.value as any }))}
                    className="w-full h-9 px-3 rounded bg-neutral-surface border border-hairline text-ink focus:outline-none focus:border-crimson"
                  >
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>
              </div>

              {/* SUBJECT */}
              <div>
                <label className="block text-ink font-semibold mb-1">Subject *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Reverse DNS PTR record configuration for BOM-1 node"
                  value={formData.subject}
                  onChange={(e) => setFormData((prev) => ({ ...prev, subject: e.target.value }))}
                  className="w-full h-9 px-3 rounded bg-neutral-surface border border-hairline text-ink focus:outline-none focus:border-crimson"
                />
              </div>

              {/* INITIAL MESSAGE */}
              <div>
                <label className="block text-ink font-semibold mb-1">Initial Engineer Note / Description *</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Detailed description of the issue or task..."
                  value={formData.initialMessage}
                  onChange={(e) => setFormData((prev) => ({ ...prev, initialMessage: e.target.value }))}
                  className="w-full p-3 rounded bg-neutral-surface border border-hairline text-ink font-body text-xs focus:outline-none focus:border-crimson resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-hairline">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="btn-secondary text-xs py-2 px-3"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createSubmitting}
                  className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5 shadow-sm"
                >
                  <Plus className="w-4 h-4" />
                  <span>{createSubmitting ? 'Creating Ticket...' : 'Create Support Ticket'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
