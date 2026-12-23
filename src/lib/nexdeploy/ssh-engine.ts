import path from 'path';
import crypto from 'crypto';
import { Client as SshClient, ClientChannel, ConnectConfig, SFTPWrapper } from 'ssh2';
import { decryptVaultSecret } from './crypto';
import { repos } from '../mongo/repositories';
import type { NxServer, NxServerCredential } from './types';

export interface SshExecResult {
  stdout: string;
  stderr: string;
  code: number | null;
  signal?: string;
  durationMs: number;
  hostKeyFingerprint?: string;
}

const MAX_OUTPUT_BYTES = 512 * 1024; // 512 KB cap per command

/**
 * Strictly escapes a single argument for POSIX sh using single quotes.
 */
export function shellQuote(value: string): string {
  return `'${String(value).replace(/'/g, `'\\''`)}'`;
}

/**
 * Strict validation for identifiers like usernames, domain names, pm2 names, database names.
 */
export function assertSafeIdentifier(value: string, label: string): string {
  const clean = (value || '').trim();
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(clean)) {
    throw new Error(`Invalid ${label}: only alphanumeric, dot, underscore, and hyphen allowed`);
  }
  return clean;
}

export function assertSafeDomain(value: string): string {
  const clean = (value || '').trim().toLowerCase();
  if (!/^(?:\*\.)?(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(clean)) {
    throw new Error(`Invalid domain name: ${clean}`);
  }
  return clean;
}

export function assertSafePort(port: number): number {
  const n = Number(port);
  if (!Number.isInteger(n) || n < 1 || n > 65535) {
    throw new Error(`Invalid port number: ${port}`);
  }
  return n;
}

/**
 * Path traversal & null-byte guard for SFTP File Manager.
 */
export function resolveSafeRemotePath(jailedRoot: string, requestedPath = '/'): string {
  if (!jailedRoot || !jailedRoot.startsWith('/')) {
    throw new Error('Authorized root must be an absolute POSIX path');
  }
  const normalizedRoot = path.posix.normalize(jailedRoot).replace(/\/+$/, '') || '/';
  const cleanReq = String(requestedPath || '/');
  if (cleanReq.includes('\0')) {
    throw new Error('Invalid path: null byte rejected');
  }
  const rel = cleanReq.startsWith('/') ? cleanReq.slice(1) : cleanReq;
  const resolved = path.posix.normalize(path.posix.join(normalizedRoot, rel));
  if (normalizedRoot !== '/' && resolved !== normalizedRoot && !resolved.startsWith(`${normalizedRoot}/`)) {
    throw new Error('Forbidden: Path traversal outside authorized directory blocked');
  }
  return resolved;
}

export class HostKeyMismatchError extends Error {
  constructor(public expected: string, public received: string) {
    super(
      `The server presented a different SSH host key (${received}) than the pinned one (${expected}). ` +
        'If you reinstalled this server, re-pin its key. Otherwise someone may be intercepting the connection.'
    );
    this.name = 'HostKeyMismatchError';
  }
}

interface Connection {
  conn: SshClient;
  fingerprint: string;
}

/** Opens a connection. A pinned host key must match; an unknown one is pinned on first use. */
async function connect(server: NxServer, cred: NxServerCredential): Promise<Connection> {
  let fingerprint = '';
  const pinned = server.hostKeyPinned ? server.hostKeyFingerprint : undefined;
  const cfg: ConnectConfig = {
    host: server.publicIp,
    port: server.sshPort || 22,
    username: server.sshUsername || 'root',
    readyTimeout: 15_000,
    keepaliveInterval: 10_000,
    keepaliveCountMax: 6,
    hostVerifier: (key: Buffer) => {
      fingerprint = `SHA256:${crypto.createHash('sha256').update(key).digest('base64').replace(/=+$/, '')}`;
      return !pinned || pinned === fingerprint;
    },
  };
  if (cred.authType === 'private_key') {
    cfg.privateKey = decryptVaultSecret(cred.privateKeyEnc);
    if (cred.passphraseEnc) cfg.passphrase = decryptVaultSecret(cred.passphraseEnc);
  } else {
    cfg.password = decryptVaultSecret(cred.passwordEnc);
  }
  if (!cfg.privateKey && !cfg.password) {
    throw new Error('The stored SSH credential could not be decrypted. Save the credential again.');
  }

  const conn = await new Promise<SshClient>((resolve, reject) => {
    const client = new SshClient();
    client.once('ready', () => resolve(client));
    client.once('error', (err) =>
      reject(pinned && fingerprint && pinned !== fingerprint ? new HostKeyMismatchError(pinned, fingerprint) : err)
    );
    client.once('close', () => reject(new Error('The SSH connection closed before login completed')));
    client.connect(cfg);
  });
  // Without a listener, a later network error would crash the process.
  conn.on('error', (err) => console.error(`[ssh] ${server.name}: ${err.message}`));

  if (!pinned && fingerprint) {
    await repos.servers.updateById(server.id, { hostKeyPinned: true, hostKeyFingerprint: fingerprint });
  }
  return { conn, fingerprint };
}

export interface RunOptions {
  timeoutMs?: number;
  /** Called for each complete output line, from stdout and stderr. */
  onLine?: (line: string, stream: 'stdout' | 'stderr') => void;
  /** Aborting it stops the command. */
  signal?: AbortSignal;
}

/** One SSH connection that runs any number of commands. Always close it. */
export class SshSession {
  private constructor(private readonly connection: Connection) {}

  static async open(server: NxServer, cred: NxServerCredential): Promise<SshSession> {
    return new SshSession(await connect(server, cred));
  }

  get fingerprint(): string {
    return this.connection.fingerprint;
  }

  close(): void {
    this.connection.conn.end();
  }

  exec(command: string, opts: RunOptions = {}, stdin?: string): Promise<SshExecResult> {
    const started = Date.now();
    const { conn, fingerprint } = this.connection;
    const { timeoutMs = 30_000, onLine, signal } = opts;
    return new Promise((resolve, reject) => {
      conn.exec(command, (err, stream) => {
        if (err) return reject(err);
        const out = { stdout: '', stderr: '' };
        const partial = { stdout: '', stderr: '' };
        let failure: Error | null = null;
        const stop = (reason: string) => {
          if (failure) return;
          failure = new Error(reason);
          stream.signal('TERM');
          stream.close();
          // Some servers never confirm the close.
          setTimeout(finish, 3000).unref();
        };
        const timer = setTimeout(() => stop(`The command did not finish within ${Math.round(timeoutMs / 1000)}s`), timeoutMs);
        const onAbort = () => stop('Cancelled');
        signal?.addEventListener('abort', onAbort, { once: true });

        let done = false;
        const finish = (code: number | null = null, sig?: string) => {
          if (done) return;
          done = true;
          clearTimeout(timer);
          signal?.removeEventListener('abort', onAbort);
          for (const key of ['stdout', 'stderr'] as const) if (partial[key] && onLine) onLine(partial[key], key);
          if (failure) return reject(failure);
          resolve({ ...out, code, signal: sig, durationMs: Date.now() - started, hostKeyFingerprint: fingerprint });
        };
        const collect = (key: 'stdout' | 'stderr') => (chunk: string) => {
          if (out[key].length < MAX_OUTPUT_BYTES) out[key] += chunk;
          if (!onLine) return;
          const lines = (partial[key] + chunk).split(/\r?\n|\r/);
          partial[key] = lines.pop() || '';
          lines.forEach((line) => onLine(line, key));
        };
        stream.setEncoding('utf8').on('data', collect('stdout'));
        stream.stderr.setEncoding('utf8').on('data', collect('stderr'));
        stream.on('close', (code: number | null, sig?: string) => finish(code, sig));
        if (signal?.aborted) onAbort();
        else if (stdin !== undefined) stream.end(stdin);
      });
    });
  }

  /**
   * Runs a bash script. It travels over stdin, so secrets in it never show up in the remote
   * process list. The braces make bash read all of it before any command can consume stdin.
   */
  script(body: string, opts: RunOptions = {}, shell = 'bash -s'): Promise<SshExecResult> {
    return this.exec(shell, opts, `{\n${body}\nexit $?\n} </dev/null\n`);
  }

  /** Opens a TCP stream from the server to `host:port`, as `ssh -L` does. */
  forward(host: string, port: number): Promise<ClientChannel> {
    return new Promise((resolve, reject) =>
      this.connection.conn.forwardOut('127.0.0.1', 0, host, port, (err, stream) => (err ? reject(err) : resolve(stream)))
    );
  }

  sftp(): Promise<SFTPWrapper> {
    return new Promise((resolve, reject) => this.connection.conn.sftp((err, sftp) => (err ? reject(err) : resolve(sftp))));
  }
}

export async function withSession<T>(
  server: NxServer,
  cred: NxServerCredential,
  fn: (session: SshSession) => Promise<T>
): Promise<T> {
  const session = await SshSession.open(server, cred);
  try {
    return await fn(session);
  } finally {
    session.close();
  }
}

/** Loads a server together with its credential, or explains what is missing. */
export async function getServerAccess(serverId?: string): Promise<{ server: NxServer; cred: NxServerCredential }> {
  const server = serverId ? await repos.servers.getById(serverId) : null;
  if (!server) throw new Error('The VPS server was not found');
  const cred = await repos.serverCredentials.findOne({ serverId: server.id });
  if (!cred) throw new Error(`No SSH credential is saved for ${server.name}`);
  return { server, cred };
}

export async function testSshConnection(
  server: NxServer,
  cred: NxServerCredential
): Promise<{
  ok: boolean;
  hostKeyFingerprint?: string;
  hostKeyMismatch?: boolean;
  osName?: string;
  latencyMs: number;
  error?: string;
}> {
  const started = Date.now();
  try {
    return await withSession(server, cred, async (session) => {
      const res = await session.exec('uname -sr');
      return {
        ok: true,
        hostKeyFingerprint: session.fingerprint,
        osName: res.stdout.trim() || 'Linux',
        latencyMs: Date.now() - started,
      };
    });
  } catch (err: any) {
    return {
      ok: false,
      latencyMs: Date.now() - started,
      error: err?.message || 'SSH connection failed',
      ...(err instanceof HostKeyMismatchError ? { hostKeyMismatch: true, hostKeyFingerprint: err.received } : {}),
    };
  }
}

export function execSshCommand(
  server: NxServer,
  cred: NxServerCredential,
  command: string,
  timeoutMs = 30_000
): Promise<SshExecResult> {
  return withSession(server, cred, (s) => s.exec(command, { timeoutMs }));
}

export function withSftp<T>(
  server: NxServer,
  cred: NxServerCredential,
  fn: (sftp: SFTPWrapper) => Promise<T>
): Promise<T> {
  return withSession(server, cred, async (s) => fn(await s.sftp()));
}