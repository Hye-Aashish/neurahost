'use client';

import React, { useEffect, useState } from 'react';
import { Play, Terminal } from 'lucide-react';
import { api, inputClass, PageHead, smallPrimary, useActions } from '@/components/portal-ui';
import type { NxServer } from '@/lib/nexdeploy/types';

interface Entry { cmd: string; server: string; out: string; err: string; code: number | null }

export default function AdminTerminalPage() {
  const { notify, toastNode } = useActions();
  const [servers, setServers] = useState<NxServer[]>([]);
  const [serverId, setServerId] = useState('');
  const [command, setCommand] = useState('');
  const [history, setHistory] = useState<Entry[]>([]);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    api('/api/nexdeploy/servers')
      .then((d) => {
        setServers(d.servers);
        setServerId(d.servers[0]?.id || '');
      })
      .catch((err) => notify(err.message, true));
  }, [notify]);

  const exec = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serverId || !command.trim()) return;
    setRunning(true);
    const entry = { cmd: command, server: servers.find((s) => s.id === serverId)?.name || '', out: '', err: '', code: null };
    try {
      const d = await api(`/api/nexdeploy/servers/${serverId}`, { action: 'exec_terminal', command });
      setHistory((h) => [{ ...entry, out: d.stdout, err: d.stderr, code: d.code }, ...h]);
      setCommand('');
    } catch (err: any) {
      setHistory((h) => [{ ...entry, err: err.message }, ...h]);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {toastNode}
      <PageHead icon={Terminal} title="SSH Terminal" description="Runs one command at a time, for up to 60 seconds. Each command starts in the home folder, and programs that wait for input do not work. Every command is written to the audit log." />
      <form onSubmit={exec} className="bg-white rounded-xl border border-hairline p-4 flex flex-col sm:flex-row gap-3">
        <select aria-label="Server" value={serverId} onChange={(e) => setServerId(e.target.value)} className={`${inputClass} sm:!w-60`}>
          {servers.length === 0 && <option value="">No server connected</option>}
          {servers.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.publicIp})</option>)}
        </select>
        <input aria-label="Command" autoComplete="off" spellCheck={false} value={command} onChange={(e) => setCommand(e.target.value)} placeholder="df -h" className={`${inputClass} font-code flex-1`} />
        <button type="submit" disabled={!serverId || running || !command.trim()} className={smallPrimary}><Play className="w-3.5 h-3.5" /> {running ? 'Running…' : 'Run'}</button>
      </form>
      <div className="bg-ink text-neutral-100 rounded-xl p-4 font-code text-xs space-y-4 min-h-[300px] max-h-[60vh] overflow-y-auto">
        {history.length === 0 && <p className="text-white/50">The output appears here.</p>}
        {history.map((h, i) => (
          <div key={history.length - i} className="border-b border-white/10 pb-3 space-y-1">
            <div className="text-emerald-400 break-all">
              {h.server} $ {h.cmd} <span className="text-white/50">({h.code === null ? 'not finished' : `exit ${h.code}`})</span>{' '}
              <button type="button" onClick={() => setCommand(h.cmd)} className="text-white/60 underline">again</button>
            </div>
            {h.out && <pre className="whitespace-pre-wrap break-words">{h.out}</pre>}
            {h.err && <pre className="whitespace-pre-wrap break-words text-rose-300">{h.err}</pre>}
          </div>
        ))}
      </div>
    </div>
  );
}
