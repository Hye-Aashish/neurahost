'use client';

import { useCallback, useEffect, useState } from 'react';
import { Database, Play } from 'lucide-react';
import { api, Badge, DataGrid, Modal, PageHead, smallBtn, smallPrimary, Table, Td, useActions } from '@/components/portal-ui';

const API = '/api/nexdeploy/client';

function DatabaseModal({ db, can, onClose }: { db: any; can: any; onClose: () => void }) {
  const { run, busy, toastNode } = useActions();
  const [data, setData] = useState<{ items: string[]; rows?: any[]; columns?: string[] } | null>(null);
  const [target, setTarget] = useState('');
  const [sql, setSql] = useState('');
  const [result, setResult] = useState<any>(null);
  const [showPassword, setShowPassword] = useState(false);
  const explore = useCallback((t = '') => run('explore', async () => {
    setData(await api(API, { action: 'explore', connectionId: db.id, target: t || undefined }));
    setTarget(t);
  }), [db.id, run]);
  useEffect(() => {
    if (can.canManageDatabases) explore();
  }, [can.canManageDatabases, explore]);
  return (
    <Modal wide title={db.name} onClose={onClose}>
      {toastNode}
      {(db.username || db.password) && (
        <p className="text-xs font-code break-all">
          {db.username && <>User: {db.username} </>}
          {db.password && <>· Password: {showPassword ? db.password : '••••••••'} <button type="button" className="text-crimson underline" onClick={() => setShowPassword(!showPassword)}>{showPassword ? 'Hide' : 'Show'}</button></>}
        </p>
      )}
      <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-4 text-xs">
        <div className="border border-hairline rounded-lg max-h-80 overflow-y-auto p-1">
          {!data && <p className="p-2 text-ink-muted">{busy === 'explore' ? 'Connecting…' : 'No tables to show.'}</p>}
          {data?.items.map((i) => <button key={i} type="button" disabled={db.engine === 'redis'} onClick={() => explore(i)} className={`block w-full text-left px-2 py-1.5 rounded font-code truncate ${target === i ? 'bg-crimson-tint text-crimson' : 'hover:bg-neutral-surface'}`}>{i}</button>)}
        </div>
        <div className="space-y-3 min-w-0">
          {data?.rows && <DataGrid rows={data.rows} columns={data.columns} />}
          {can.canExecuteDbQueries && !['mongodb', 'redis'].includes(db.engine) && (
            <>
              <textarea aria-label="SQL query" rows={3} value={sql} onChange={(e) => setSql(e.target.value)} placeholder="SELECT … (read-only)" className="w-full p-3 rounded-md border border-hairline font-code" />
              <button type="button" disabled={!sql.trim() || busy === 'query'} className={smallPrimary} onClick={() => run('query', async () => {
                setResult(null);
                setResult(await api(API, { action: 'query', connectionId: db.id, query: sql }));
              })}><Play className="w-3.5 h-3.5" /> Run</button>
              {result && <DataGrid rows={result.rows} columns={result.columns} />}
            </>
          )}
        </div>
      </div>
    </Modal>
  );
}

export default function ClientDatabasesPage() {
  const { notify, toastNode } = useActions();
  const [data, setData] = useState<any>(null);
  const [open, setOpen] = useState<any>(null);
  useEffect(() => {
    api(API).then(setData, (err) => notify(err.message, true));
  }, [notify]);

  if (!data) return <>{toastNode}<p className="text-xs text-ink-muted p-6">Loading databases…</p></>;
  const can = data.permission.actions;
  if (!can.canManageDatabases && !can.canExecuteDbQueries) {
    return <p className="bg-white rounded-xl border border-hairline p-8 text-sm text-ink-muted">Database access is not enabled for your account. Contact support if you need it.</p>;
  }
  return (
    <div className="space-y-6">
      {toastNode}
      <PageHead icon={Database} title="My Databases" />
      <Table head={['Name', 'Engine', 'Database', 'Host', 'Status', '']} empty="No database is assigned to your account.">
        {data.databases.map((d: any) => (
          <tr key={d.id}>
            <Td className="font-semibold">{d.name}</Td>
            <Td>{d.engine}</Td>
            <Td className="font-code">{d.databaseName || '—'}</Td>
            <Td className="font-code">{d.host ? `${d.host}:${d.port}` : 'Hidden'}</Td>
            <Td><Badge value={d.status} /></Td>
            <Td className="text-right"><button type="button" onClick={() => setOpen(d)} className={smallBtn}>Open</button></Td>
          </tr>
        ))}
      </Table>
      {open && <DatabaseModal db={open} can={can} onClose={() => setOpen(null)} />}
    </div>
  );
}
