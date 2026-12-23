'use client';

import { useEffect, useState } from 'react';
import { ExternalLink, KeyRound } from 'lucide-react';
import { api, PageHead, smallBtn, Table, Td, useActions } from '@/components/portal-ui';

const API = '/api/nexdeploy/client';

export default function ClientVaultPage() {
  const { run, busy, notify, toastNode } = useActions();
  const [creds, setCreds] = useState<any[] | null>(null);
  const [shown, setShown] = useState<Record<string, string>>({});
  useEffect(() => {
    api(API).then((d) => setCreds(d.credentials), (err) => notify(err.message, true));
  }, [notify]);

  const toggle = (id: string) => {
    if (shown[id] !== undefined) {
      const { [id]: _hidden, ...rest } = shown;
      setShown(rest);
      return;
    }
    run(id, async () => {
      const { secret } = await api(API, { action: 'reveal_credential', id });
      setShown((s) => ({ ...s, [id]: secret }));
    });
  };

  return (
    <div className="space-y-6">
      {toastNode}
      <PageHead icon={KeyRound} title="Access Credentials" description="Logins that support has shared with you. Showing a password is recorded." />
      <Table head={['Name', 'Type', 'User', 'Host', 'Secret']} empty={creds ? 'No credentials have been shared with you.' : 'Loading…'}>
        {creds?.map((c) => (
          <tr key={c.id}>
            <Td className="font-semibold">
              {c.label}
              {c.loginUrl && <a href={c.loginUrl} target="_blank" rel="noreferrer" aria-label={`Open ${c.label}`} className="ml-2 text-crimson inline-flex align-middle"><ExternalLink className="w-3 h-3" /></a>}
            </Td>
            <Td>{c.type.replace(/_/g, ' ')}</Td>
            <Td className="font-code">{c.username || '—'}</Td>
            <Td className="font-code">{c.hostname ? `${c.hostname}${c.port ? `:${c.port}` : ''}` : '—'}</Td>
            <Td>
              {c.canReveal ? (
                <span className="inline-flex items-center gap-2">
                  {shown[c.id] !== undefined && <code className="break-all">{shown[c.id]}</code>}
                  <button type="button" disabled={busy === c.id} onClick={() => toggle(c.id)} className={smallBtn}>{shown[c.id] !== undefined ? 'Hide' : 'Show'}</button>
                </span>
              ) : <span className="text-ink-muted">Ask support</span>}
            </Td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
