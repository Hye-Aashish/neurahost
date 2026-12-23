'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

/** Calls a JSON API and throws the server's own message when it refuses. */
export async function api<T = any>(url: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  const form = body instanceof FormData;
  const res = await fetch(url, {
    method,
    headers: body === undefined || form ? undefined : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || data?.success === false) {
    throw Object.assign(new Error(data?.error || `The request failed (${res.status})`), { data });
  }
  return data as T;
}

/**
 * Shared page behaviour: one toast, one busy marker, and `run`, which reports errors
 * instead of leaving a click without any visible result.
 */
export function useActions() {
  const [toast, setToast] = useState<{ text: string; error: boolean } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();

  const notify = useCallback((text: string, error = false) => {
    clearTimeout(timer.current);
    setToast({ text, error });
    timer.current = setTimeout(() => setToast(null), error ? 9000 : 4500);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);

  const run = useCallback(
    async (key: string, fn: () => Promise<string | void>): Promise<boolean> => {
      setBusy(key);
      try {
        const message = await fn();
        if (message) notify(message);
        return true;
      } catch (err: any) {
        notify(err?.message || 'Something went wrong', true);
        return false;
      } finally {
        setBusy(null);
      }
    },
    [notify]
  );

  const toastNode = toast && (
    <div
      role={toast.error ? 'alert' : 'status'}
      className={`fixed bottom-6 right-6 z-[60] max-w-md text-white text-xs px-4 py-3 rounded-xl shadow-lg flex items-start gap-3 break-words ${
        toast.error ? 'bg-rose-700' : 'bg-ink'
      }`}
    >
      <span className="min-w-0">{toast.text}</span>
      <button type="button" aria-label="Dismiss" onClick={() => setToast(null)}>
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
  return { notify, run, busy, toastNode };
}

/** Waits for a background job and reports its output while it runs. */
export async function waitForJob(jobId: string, onOutput?: (output: string) => void): Promise<void> {
  for (;;) {
    const { job } = await api(`/api/nexdeploy/ops?module=job&id=${encodeURIComponent(jobId)}`);
    if (job.output) onOutput?.(job.output);
    if (job.status === 'completed') return;
    if (['failed', 'dead', 'cancelled'].includes(job.status)) throw new Error(job.lastError || 'The job failed');
    await new Promise((r) => setTimeout(r, 2000));
  }
}

export const inputClass =
  'w-full h-9 px-3 rounded-md bg-neutral-surface border border-hairline text-xs text-ink disabled:opacity-60';
export const smallBtn = 'btn-secondary !h-auto !min-h-0 text-[11px] py-1.5 px-2.5 gap-1 disabled:opacity-50';
export const smallPrimary = 'btn-primary !h-auto !min-h-0 text-[11px] py-1.5 px-3 gap-1 disabled:opacity-50';
export const dangerBtn =
  'inline-flex items-center gap-1 px-2 py-1.5 rounded-md border border-hairline text-[11px] text-rose-600 hover:bg-rose-50 disabled:opacity-50';

export function PageHead(p: {
  title: string;
  description?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  onRefresh?: () => void;
  children?: React.ReactNode;
}) {
  const Icon = p.icon;
  return (
    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="font-display font-bold text-2xl text-ink tracking-tight flex items-center gap-2">
          {Icon && <Icon className="w-5 h-5 text-crimson shrink-0" />}
          {p.title}
        </h1>
        {p.description && <p className="text-xs sm:text-sm text-ink-muted mt-1 max-w-3xl">{p.description}</p>}
      </div>
      <div className="flex flex-wrap gap-2 shrink-0">
        {p.onRefresh && (
          <button type="button" onClick={p.onRefresh} className={smallBtn}>
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        )}
        {p.children}
      </div>
    </div>
  );
}

export function Field({ label, hint, wide, children }: { label: string; hint?: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <label className={`block text-xs ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="block font-semibold text-ink mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-ink-muted mt-1">{hint}</span>}
    </label>
  );
}

export function Check({ label, checked, onChange, disabled }: { label: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-xs text-ink cursor-pointer">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export function Modal(p: { title: string; onClose: () => void; wide?: boolean; children: React.ReactNode }) {
  const { onClose } = p;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 bg-ink/60 flex items-center justify-center p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={p.title}
        className={`bg-white rounded-2xl w-full p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto ${p.wide ? 'max-w-4xl' : 'max-w-xl'}`}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display font-bold text-lg text-ink min-w-0 break-words">{p.title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="p-1.5 text-ink-muted hover:text-ink">
            <X className="w-4 h-4" />
          </button>
        </div>
        {p.children}
      </div>
    </div>
  );
}

const TONES: Array<[RegExp, string]> = [
  [/^(online|running|succeeded|active|connected|verified|up|completed|applied|success|allow|processed|on)$/, 'bg-emerald-50 text-emerald-700 border-emerald-200'],
  [/^(failed|error|down|expired|unreachable|rejected|critical|deny|invalid|suspended)$/, 'bg-rose-50 text-rose-700 border-rose-200'],
  [/^(queued|deploying|pending|awaiting_approval|expiring|warning|limit|pending_manual|draft)$/, 'bg-amber-50 text-amber-800 border-amber-200'],
];
export function Badge({ value }: { value?: string }) {
  const v = value || 'unknown';
  const tone = TONES.find(([re]) => re.test(v))?.[1] || 'bg-neutral-surface text-ink-muted border-hairline';
  return (
    <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold uppercase whitespace-nowrap ${tone}`}>
      {v.replace(/_/g, ' ')}
    </span>
  );
}

/** Table with the shared look. `empty` is shown when there are no rows. */
export function Table({ head, empty, children }: { head: string[]; empty: string; children: React.ReactNode }) {
  return (
    <div className="bg-white rounded-xl border border-hairline overflow-x-auto">
      <table className="w-full text-xs text-left">
        <thead className="bg-neutral-surface border-b border-hairline text-ink-muted uppercase text-[10px]">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="px-4 py-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {React.Children.count(children) > 0 ? (
            children
          ) : (
            <tr>
              <td colSpan={head.length} className="px-4 py-8 text-center text-ink-muted">
                {empty}
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
export const Td = ({ className = '', ...p }: React.TdHTMLAttributes<HTMLTableCellElement>) => (
  <td className={`px-4 py-3 align-top ${className}`} {...p} />
);

export function Console({ text, className = 'max-h-96' }: { text: string; className?: string }) {
  const ref = useRef<HTMLPreElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [text]);
  return (
    <pre ref={ref} className={`p-4 rounded-xl bg-ink text-neutral-100 text-[11px] font-code whitespace-pre-wrap break-words overflow-auto ${className}`}>
      {text}
    </pre>
  );
}

const cell = (v: unknown) => (v === null || v === undefined ? 'NULL' : typeof v === 'object' ? JSON.stringify(v) : String(v));
/** Rows of a database query or table preview. */
export function DataGrid({ rows, columns }: { rows: any[]; columns?: string[] }) {
  if (rows.length === 0) return <p className="text-xs text-ink-muted py-2">No rows.</p>;
  const cols = columns?.length ? columns : Array.from(new Set(rows.flatMap((r) => Object.keys(r))));
  return (
    <div className="overflow-auto max-h-80 border border-hairline rounded-lg">
      <table className="text-[11px] font-code text-left">
        <thead className="bg-neutral-surface sticky top-0">
          <tr>{cols.map((c) => <th key={c} className="px-2.5 py-2 whitespace-nowrap">{c}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-hairline">
          {rows.map((r, i) => (
            <tr key={i}>
              {cols.map((c) => <td key={c} title={cell(r[c])} className="px-2.5 py-1.5 max-w-[280px] truncate">{cell(r[c])}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export const when = (iso?: string) => (iso ? new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—');
export function bytes(n?: number): string {
  if (n === undefined || n === null) return '—';
  if (n < 1024) return `${n} B`;
  const units = ['KB', 'MB', 'GB', 'TB'];
  let v = n / 1024;
  let i = 0;
  for (; v >= 1024 && i < units.length - 1; i++) v /= 1024;
  return `${v.toFixed(1)} ${units[i]}`;
}
