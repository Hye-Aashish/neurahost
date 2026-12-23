'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { File as FileIcon, Folder, Trash2 } from 'lucide-react';
import { bytes, dangerBtn, Modal, smallBtn, smallPrimary, Table, Td, useActions, when } from './portal-ui';

export interface FileEntry {
  name: string;
  isDirectory: boolean;
  isLink?: boolean;
  size: number;
  mtime: string;
  permissions: string;
}
export interface FileBackend {
  list: (path: string) => Promise<FileEntry[]>;
  read: (path: string) => Promise<string>;
  write: (path: string, content: string) => Promise<void>;
  remove: (path: string) => Promise<void>;
  upload: (folder: string, file: File) => Promise<void>;
  mkdir?: (path: string) => Promise<void>;
  rename?: (from: string, to: string) => Promise<void>;
  downloadUrl?: (path: string) => string;
}

/** Browses one folder tree. `backend` must keep its identity while the same tree is open. */
export default function FileManager({ backend }: { backend: FileBackend }) {
  const { run, busy, toastNode } = useActions();
  const [path, setPath] = useState('/');
  const [entries, setEntries] = useState<FileEntry[]>([]);
  const [editing, setEditing] = useState<{ path: string; content: string } | null>(null);
  const upload = useRef<HTMLInputElement>(null);

  const open = useCallback(
    (target: string) => run('open', async () => {
      setEntries(await backend.list(target));
      setPath(target);
    }),
    [backend, run]
  );
  useEffect(() => {
    setEntries([]);
    setPath('/');
    open('/');
  }, [open]);

  const at = (name: string) => `${path === '/' ? '' : path}/${name}`;
  const change = (fn: () => Promise<void>, message: string) => run('change', async () => {
    await fn();
    setEntries(await backend.list(path));
    return message;
  });
  const askName = (question: string, current = '') => {
    const name = prompt(question, current)?.trim();
    if (name && /[/\\]/.test(name)) alert('A name cannot contain a slash.');
    else return name || null;
    return null;
  };
  const parts = path.split('/').filter(Boolean);

  return (
    <div className="space-y-3 text-xs">
      {toastNode}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Folder" className="font-code flex flex-wrap items-center gap-1">
          <button type="button" onClick={() => open('/')} className="text-crimson hover:underline">root</button>
          {parts.map((p, i) => (
            <span key={i}>/ <button type="button" onClick={() => open(`/${parts.slice(0, i + 1).join('/')}`)} className="text-crimson hover:underline">{p}</button></span>
          ))}
        </nav>
        <div className="flex gap-1.5">
          <button type="button" disabled={Boolean(busy)} onClick={() => { const n = askName('Name of the new file'); if (n) setEditing({ path: at(n), content: '' }); }} className={smallBtn}>New file</button>
          {backend.mkdir && <button type="button" disabled={Boolean(busy)} onClick={() => { const n = askName('Name of the new folder'); if (n) change(() => backend.mkdir!(at(n)), 'Folder created.'); }} className={smallBtn}>New folder</button>}
          <button type="button" disabled={Boolean(busy)} onClick={() => upload.current?.click()} className={smallPrimary}>{busy === 'change' ? 'Working…' : 'Upload'}</button>
          <input
            ref={upload}
            type="file"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              if (entries.some((x) => x.name === file.name) && !confirm(`Replace ${file.name}?`)) return;
              change(() => backend.upload(path, file), `Uploaded ${file.name}.`);
            }}
          />
        </div>
      </div>
      <Table head={['Name', 'Permissions', 'Size', 'Changed', '']} empty={busy === 'open' ? 'Loading…' : 'This folder is empty.'}>
        {entries.map((e) => (
          <tr key={e.name}>
            <Td className="font-code">
              <button
                type="button"
                className="inline-flex items-center gap-2 hover:underline text-left break-all"
                onClick={() => (e.isDirectory ? open(at(e.name)) : run('open', async () => setEditing({ path: at(e.name), content: await backend.read(at(e.name)) })))}
              >
                {e.isDirectory ? <Folder className="w-3.5 h-3.5 text-crimson shrink-0" /> : <FileIcon className="w-3.5 h-3.5 text-ink-muted shrink-0" />}
                {e.name}{e.isLink ? ' (link)' : ''}
              </button>
            </Td>
            <Td className="font-code text-ink-muted">{e.permissions}</Td>
            <Td className="whitespace-nowrap">{e.isDirectory ? '—' : bytes(e.size)}</Td>
            <Td className="text-ink-muted whitespace-nowrap">{when(e.mtime)}</Td>
            <Td className="text-right whitespace-nowrap space-x-1.5">
              {backend.downloadUrl && !e.isDirectory && <a href={backend.downloadUrl(at(e.name))} className={smallBtn}>Download</a>}
              {backend.rename && <button type="button" onClick={() => { const n = askName('New name', e.name); if (n && n !== e.name) change(() => backend.rename!(at(e.name), at(n)), 'Renamed.'); }} className={smallBtn}>Rename</button>}
              <button type="button" aria-label={`Delete ${e.name}`} onClick={() => confirm(`Delete ${e.name}? This cannot be undone.`) && change(() => backend.remove(at(e.name)), `Deleted ${e.name}.`)} className={dangerBtn}><Trash2 className="w-3.5 h-3.5" /></button>
            </Td>
          </tr>
        ))}
      </Table>
      {editing && (
        <Modal wide title={editing.path} onClose={() => setEditing(null)}>
          <textarea aria-label="File content" spellCheck={false} rows={22} value={editing.content} onChange={(e) => setEditing({ ...editing, content: e.target.value })} className="w-full p-3 rounded-md border border-hairline font-code text-xs" />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditing(null)} className={smallBtn}>Cancel</button>
            <button type="button" disabled={Boolean(busy)} className={smallPrimary} onClick={async () => { if (await change(() => backend.write(editing.path, editing.content), 'Saved.')) setEditing(null); }}>Save</button>
          </div>
        </Modal>
      )}
    </div>
  );
}
