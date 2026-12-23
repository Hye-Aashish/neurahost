'use client';

import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Check, dangerBtn, Field, inputClass, smallBtn, smallPrimary, Table, Td } from './portal-ui';

export interface DnsRecord {
  id?: string;
  type: string;
  name: string;
  content: string;
  ttl: number;
  proxied: boolean;
  priority?: number;
}
const TYPES = ['A', 'AAAA', 'CNAME', 'TXT', 'MX', 'NS'];
const PROXYABLE = ['A', 'AAAA', 'CNAME'];
const EMPTY: DnsRecord = { type: 'A', name: '', content: '', ttl: 1, proxied: false };

export default function DnsEditor({ records, busy, onSave, onDelete }: {
  records: DnsRecord[];
  busy: boolean;
  onSave: (r: DnsRecord) => Promise<boolean>;
  onDelete: (r: DnsRecord) => void;
}) {
  const [form, setForm] = useState<DnsRecord>(EMPTY);
  const set = (changes: Partial<DnsRecord>) => setForm({ ...form, ...changes });
  return (
    <div className="space-y-4">
      <form
        className="grid grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await onSave({ ...form, proxied: form.proxied && PROXYABLE.includes(form.type) })) setForm(EMPTY);
        }}
      >
        <Field label="Type">
          <select value={form.type} disabled={Boolean(form.id)} onChange={(e) => set({ type: e.target.value })} className={inputClass}>
            {TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Name"><input required value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="www" className={inputClass} /></Field>
        <Field label="Content"><input required value={form.content} onChange={(e) => set({ content: e.target.value })} className={inputClass} /></Field>
        {form.type === 'MX' ? (
          <Field label="Priority"><input type="number" min={0} max={65535} value={form.priority ?? 10} onChange={(e) => set({ priority: Number(e.target.value) })} className={inputClass} /></Field>
        ) : PROXYABLE.includes(form.type) ? (
          <Check label="Cloudflare proxy" checked={form.proxied} onChange={(v) => set({ proxied: v })} />
        ) : <span />}
        <button type="submit" disabled={busy} className={smallPrimary}>{form.id ? 'Save changes' : 'Add record'}</button>
        {form.id && <button type="button" onClick={() => setForm(EMPTY)} className={smallBtn}>Cancel</button>}
      </form>
      <Table head={['Type', 'Name', 'Content', 'Proxy', '']} empty="No records.">
        {records.map((r) => (
          <tr key={r.id}>
            <Td className="font-bold">{r.type}</Td>
            <Td className="font-code break-all">{r.name}</Td>
            <Td className="font-code break-all max-w-md">{r.priority !== undefined ? `${r.priority} ` : ''}{r.content}</Td>
            <Td>{r.proxied ? 'On' : 'Off'}</Td>
            <Td className="text-right whitespace-nowrap space-x-1.5">
              {TYPES.includes(r.type) && <button type="button" onClick={() => setForm({ id: r.id, type: r.type, name: r.name, content: r.content, ttl: r.ttl, proxied: r.proxied, priority: r.priority })} className={smallBtn}>Edit</button>}
              <button type="button" aria-label={`Delete ${r.type} ${r.name}`} disabled={busy} onClick={() => confirm(`Delete ${r.type} ${r.name} (${r.content})?`) && onDelete(r)} className={dangerBtn}><Trash2 className="w-3.5 h-3.5" /></button>
            </Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
