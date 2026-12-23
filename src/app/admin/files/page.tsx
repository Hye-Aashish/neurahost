'use client';

import { useEffect, useMemo, useState } from 'react';
import { FolderOpen } from 'lucide-react';
import FileManager, { FileBackend } from '@/components/FileManager';
import { api, Field, inputClass, PageHead, useActions } from '@/components/portal-ui';
import type { NxServer } from '@/lib/nexdeploy/types';

const OPS = '/api/nexdeploy/ops';

function adminBackend(serverId: string, rootPath: string): FileBackend {
  const call = (action: string, body: Record<string, unknown>) => api(OPS, { action, serverId, rootPath, ...body });
  return {
    list: async (path) => (await call('sftp_list', { path })).entries,
    read: async (path) => (await call('sftp_read', { path })).content,
    write: (path, content) => call('sftp_write', { path, content }),
    remove: (path) => call('sftp_delete', { path }),
    mkdir: (path) => call('sftp_mkdir', { path }),
    rename: (path, newPath) => call('sftp_rename', { path, newPath }),
    upload: (folder, file) => {
      const form = new FormData();
      Object.entries({ serverId, rootPath, path: folder, file }).forEach(([k, v]) => form.append(k, v));
      return api(OPS, form);
    },
    downloadUrl: (path) => `${OPS}?${new URLSearchParams({ module: 'download_file', serverId, rootPath, path })}`,
  };
}

export default function AdminFilesPage() {
  const { notify, toastNode } = useActions();
  const [servers, setServers] = useState<NxServer[] | null>(null);
  const [roots, setRoots] = useState<string[]>([]);
  const [serverId, setServerId] = useState('');
  const [root, setRoot] = useState('');

  useEffect(() => {
    Promise.all([api('/api/nexdeploy/servers'), api(`${OPS}?module=file_roots`)])
      .then(([s, r]) => {
        setServers(s.servers);
        setRoots(r.roots);
        setServerId(s.servers[0]?.id || '');
        setRoot(r.roots[0]);
      })
      .catch((err) => notify(err.message, true));
  }, [notify]);
  const backend = useMemo(() => (serverId && root ? adminBackend(serverId, root) : null), [serverId, root]);

  return (
    <div className="space-y-6">
      {toastNode}
      <PageHead icon={FolderOpen} title="File Manager (SFTP)" description="Only the folders listed here can be opened. Every read and change is written to the audit log." />
      <div className="bg-white rounded-xl border border-hairline p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="Server">
          <select value={serverId} onChange={(e) => setServerId(e.target.value)} className={inputClass}>
            {!servers?.length && <option value="">No server connected</option>}
            {servers?.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.publicIp})</option>)}
          </select>
        </Field>
        <Field label="Folder">
          <select value={root} onChange={(e) => setRoot(e.target.value)} className={inputClass}>
            {roots.map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
      </div>
      {backend && <FileManager backend={backend} />}
    </div>
  );
}
