'use client';

import React, { useState, useEffect } from 'react';
import { LifeBuoy, Send, CheckCircle2, MessageSquare, AlertCircle, RefreshCw, Clock } from 'lucide-react';
import { Ticket } from '@/lib/db';

export default function TicketsDashboardPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [currentUser, setCurrentUser] = useState<{ id?: string; name?: string; email?: string }>({});
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);
  const [subject, setSubject] = useState('');
  const [dept, setDept] = useState<Ticket['department']>('Technical NOC');
  const [priority, setPriority] = useState<Ticket['priority']>('medium');
  const [message, setMessage] = useState('');
  const [ticketCreated, setTicketCreated] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [replyTexts, setReplyTexts] = useState<{ [ticketId: string]: string }>({});
  const [replyLoading, setReplyLoading] = useState<{ [ticketId: string]: boolean }>({});

  const fetchTickets = async () => {
    try {
      const [tktRes, meRes] = await Promise.all([
        fetch('/api/tickets'),
        fetch('/api/auth/me'),
      ]);
      const data = await tktRes.json();
      const meData = await meRes.json();
      if (data.success) {
        setTickets(data.tickets);
      }
      if (meData.authenticated && meData.user) {
        setCurrentUser(meData.user);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const handleSendClientReply = async (ticketId: string, clientName: string) => {
    const text = replyTexts[ticketId]?.trim();
    if (!text) return;

    setReplyLoading((prev) => ({ ...prev, [ticketId]: true }));
    try {
      const res = await fetch(`/api/tickets/${ticketId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sender: 'client',
          senderName: currentUser.name || clientName || 'Client',
          message: text,
        }),
      });
      if (res.ok) {
        setReplyTexts((prev) => ({ ...prev, [ticketId]: '' }));
        fetchTickets();
      }
    } catch (err) {
      console.error(err);
    } finally {
      setReplyLoading((prev) => ({ ...prev, [ticketId]: false }));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject || !message) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject,
          department: dept,
          priority,
          message,
        }),
      });
      if (res.ok) {
        setTicketCreated(true);
        setShowNew(false);
        setSubject('');
        setMessage('');
        fetchTickets();
        setTimeout(() => setTicketCreated(false), 5000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-ink tracking-tight">
            NOC Support Tickets
          </h1>
          <p className="font-body text-xs text-ink-muted mt-1">
            Talk directly with our Mumbai &amp; Bengaluru systems engineers.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchTickets}
            className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => setShowNew(!showNew)}
            className="btn-primary text-xs py-2 px-3.5 self-start sm:self-auto"
          >
            {showNew ? 'Close Form' : '+ Open New Ticket'}
          </button>
        </div>
      </div>

      {ticketCreated && (
        <div className="p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>Ticket created successfully! A senior NOC engineer will respond in &lt; 15 minutes.</span>
        </div>
      )}

      {/* NEW TICKET FORM */}
      {showNew && (
        <form onSubmit={handleCreate} className="card-clean p-6 bg-white border border-hairline rounded-xl space-y-4 font-mono text-xs shadow-card animate-in fade-in">
          <h3 className="font-display font-bold text-lg text-ink">
            Submit Support Ticket
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-ink font-semibold mb-1">Subject *</label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief summary of the issue..."
                className="w-full px-3 py-2 rounded-md bg-neutral-surface border border-hairline text-ink font-mono text-xs focus:outline-none focus:border-crimson"
              />
            </div>
            <div>
              <label className="block text-ink font-semibold mb-1">Department</label>
              <select
                value={dept}
                onChange={(e) => setDept(e.target.value as any)}
                className="w-full px-3 py-2 rounded-md bg-neutral-surface border border-hairline text-ink font-mono text-xs focus:outline-none focus:border-crimson"
              >
                <option value="Technical NOC">Technical Support Desk</option>
                <option value="Billing & GST">Billing &amp; GST Tax Department</option>
                <option value="Site Migration">Site Migration Team</option>
                <option value="Sales">Sales &amp; Upgrades</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-ink font-semibold mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as any)}
              className="w-full max-w-xs px-3 py-2 rounded-md bg-neutral-surface border border-hairline text-ink font-mono text-xs focus:outline-none focus:border-crimson"
            >
              <option value="low">Low (General guidance)</option>
              <option value="medium">Medium (Standard investigation)</option>
              <option value="high">High (Service degraded)</option>
              <option value="critical">Critical (Production outage)</option>
            </select>
          </div>

          <div>
            <label className="block text-ink font-semibold mb-1">Detailed Message *</label>
            <textarea
              required
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Provide IP address, error logs, or specific URL..."
              className="w-full p-3 rounded-md bg-neutral-surface border border-hairline text-ink font-body text-xs focus:outline-none focus:border-crimson resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setShowNew(false)}
              className="btn-secondary text-xs py-2 px-3"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="btn-primary text-xs py-2 px-4 flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{submitting ? 'Submitting...' : 'Submit to NOC'}</span>
            </button>
          </div>
        </form>
      )}

      {/* TICKETS LIST */}
      <div className="space-y-4">
        {loading ? (
          <div className="p-8 text-center font-mono text-xs text-ink-muted">
            Loading tickets...
          </div>
        ) : tickets.length === 0 ? (
          <div className="card-clean p-8 text-center bg-white border border-hairline rounded-xl font-mono text-xs text-ink-muted">
            No active support tickets found. Everything is running smoothly.
          </div>
        ) : (
          tickets.map((t) => (
            <div
              key={t.id}
              className="card-clean p-6 bg-white border border-hairline rounded-xl space-y-4 hover:border-crimson/30 transition-all shadow-xs"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-hairline pb-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-bold text-crimson bg-crimson-tint px-2 py-0.5 rounded">
                    {t.id}
                  </span>
                  <span className="font-semibold text-sm text-ink">{t.subject}</span>
                </div>
                <div className="flex items-center gap-2 font-mono text-xs">
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      t.priority === 'critical'
                        ? 'bg-rose-50 text-rose-600 border border-rose-200'
                        : t.priority === 'high'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-neutral-surface text-ink-muted'
                    }`}
                  >
                    {t.priority}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                      t.status === 'resolved'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : t.status === 'in-progress'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-rose-50 text-rose-600 border border-rose-200'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
              </div>

              {/* MESSAGES */}
              <div className="space-y-3 font-body text-xs">
                {t.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`p-3.5 rounded-lg leading-relaxed ${
                      m.sender === 'admin'
                        ? 'bg-neutral-surface border-l-4 border-crimson'
                        : 'bg-neutral-surface/50 border border-hairline'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1 text-[11px] font-mono text-ink-muted">
                      <strong className={m.sender === 'admin' ? 'text-crimson font-bold' : 'text-ink'}>
                        {m.senderName} {m.sender === 'admin' ? '(NOC Engineer)' : ''}
                      </strong>
                      <span>
                        {new Date(m.timestamp).toLocaleString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <p className="text-ink">{m.message}</p>
                  </div>
                ))}
              </div>

              {/* CLIENT FOLLOW-UP REPLY BOX */}
              {t.status !== 'closed' && (
                <div className="pt-3 border-t border-hairline flex gap-2">
                  <input
                    type="text"
                    value={replyTexts[t.id] || ''}
                    onChange={(e) =>
                      setReplyTexts((prev) => ({ ...prev, [t.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSendClientReply(t.id, t.userName);
                      }
                    }}
                    placeholder="Type follow-up reply to NOC engineers..."
                    className="flex-1 px-3 py-2 rounded-md bg-neutral-surface border border-hairline text-ink font-body text-xs focus:outline-none focus:border-crimson"
                  />
                  <button
                    type="button"
                    disabled={replyLoading[t.id] || !replyTexts[t.id]?.trim()}
                    onClick={() => handleSendClientReply(t.id, t.userName)}
                    className="btn-primary text-xs py-2 px-3 flex items-center gap-1 shrink-0"
                  >
                    <Send className="w-3 h-3" />
                    <span>{replyLoading[t.id] ? 'Sending...' : 'Reply'}</span>
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
