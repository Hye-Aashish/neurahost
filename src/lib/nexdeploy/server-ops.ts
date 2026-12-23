import path from 'path';
import type { Readable } from 'stream';
import type { FileEntryWithStats, SFTPWrapper, Stats } from 'ssh2';
import { repos, DEFAULT_ORG_ID, genId } from '../mongo/repositories';
import { bindingValue } from './database-adapters';
import * as sh from './deploy-scripts';
import { runAsAppUser } from './deploy-runner';
import { selectPackages } from './setup-engine';
import {
  assertSafeDomain,
  getServerAccess,
  resolveSafeRemotePath,
  shellQuote as q,
  SshExecResult,
  SshSession,
  withSession,
} from './ssh-engine';
import { assertSafeConfigPath } from './webserver-adapters';
import type { NxApplication, NxBackup, NxDbConnection, NxFirewallRule, NxServer, NxSslCertificate } from './types';

const MINUTE = 60_000;

/** Runs a script as the SSH user and turns a failure into an error with the most useful message. */
async function runScript(session: SshSession, body: string, timeoutMs = MINUTE): Promise<SshExecResult> {
  const res = await session.script(`${sh.prelude()}\n${body}`, { timeoutMs });
  if (res.code !== 0) {
    const lines = `${res.stdout}\n${res.stderr}`.trim().split('\n');
    const reported = lines.filter((l) => l.startsWith('ERROR: ')).pop()?.slice(7);
    throw new Error(reported || lines.slice(-3).join(' ').slice(0, 400) || `Command failed with exit code ${res.code}`);
  }
  return res;
}

async function onServer<T>(serverId: string | undefined, fn: (session: SshSession, server: NxServer) => Promise<T>) {
  const { server, cred } = await getServerAccess(serverId);
  return withSession(server, cred, (s) => fn(s, server));
}

// ---------------------------------------------------------------- software

export async function installSoftware(
  serverId: string,
  packageIds: string[],
  versions: Record<string, string>,
  onProgress: (output: string) => Promise<void>
): Promise<string> {
  const packages = selectPackages(packageIds);
  if (packages.length === 0) throw new Error('Select at least one package');
  return onServer(serverId, async (session) => {
    let output = '';
    for (const p of packages) {
      output += `\n== ${p.label}\n`;
      await onProgress(output);
      const res = await session.script(
        `${sh.prelude()}\n{ ${p.buildInstallCmd(versions[p.id])}; } 2>&1 && ${p.checkCmd} 2>&1 | head -n 1`,
        { timeoutMs: 15 * MINUTE }
      );
      output += res.stdout.slice(-8000);
      if (res.code !== 0) throw Object.assign(new Error(`${p.label} could not be installed`), { output });
    }
    return output;
  });
}

// ---------------------------------------------------------------- firewall

const portRange = (port: string): [number, number] => {
  if (!port || port === 'any') return [1, 65535];
  const [from, to = from] = port.split(':').map(Number);
  return [from, to];
};

/** True when a rule could block the port that NexDeploy and the admins use for SSH. */
export function wouldBlockSsh(rule: Pick<NxFirewallRule, 'port' | 'protocol' | 'action'>, sshPort: number): boolean {
  if (rule.action === 'allow' || rule.protocol === 'udp') return false;
  const [from, to] = portRange(rule.port);
  return sshPort >= from && sshPort <= to;
}

export function validateFirewallRule(input: any): Pick<NxFirewallRule, 'port' | 'protocol' | 'action' | 'sourceIp'> {
  const port = String(input.port || 'any').trim().toLowerCase().replace('-', ':');
  const [from, to] = portRange(port);
  const validPort = port === 'any' || (/^\d{1,5}(:\d{1,5})?$/.test(port) && from >= 1 && to <= 65535 && from <= to);
  if (!validPort) throw new Error('Port must be a number, a range such as 8000:8100, or "any"');
  let protocol = String(input.protocol || 'tcp');
  if (!['tcp', 'udp', 'any'].includes(protocol)) throw new Error('Protocol must be tcp, udp or any');
  if (port.includes(':') && protocol === 'any') protocol = 'tcp'; // UFW needs a protocol for ranges.
  const action = String(input.action || 'allow');
  if (!['allow', 'deny', 'limit'].includes(action)) throw new Error('Action must be allow, deny or limit');
  const source = String(input.sourceIp || '').trim();
  const anywhere = !source || /^any(where)?$/i.test(source);
  if (!anywhere && !/^(\d{1,3}(\.\d{1,3}){3}(\/\d{1,2})?|[0-9a-f:]*:[0-9a-f:]*(\/\d{1,3})?)$/i.test(source)) {
    throw new Error('Source must be an IP address, a CIDR range or "Any"');
  }
  if (port === 'any' && anywhere) throw new Error('Give a port or a source address. A rule for everything is not useful.');
  return {
    port,
    protocol: protocol as NxFirewallRule['protocol'],
    action: action as NxFirewallRule['action'],
    sourceIp: anywhere ? 'Any' : source,
  };
}

function ufwRule(r: NxFirewallRule): string {
  return [
    r.action,
    ...(r.protocol !== 'any' ? ['proto', r.protocol] : []),
    'from',
    r.sourceIp === 'Any' ? 'any' : r.sourceIp,
    'to any',
    ...(r.port !== 'any' ? ['port', r.port] : []),
  ].join(' ');
}

/** Keeps SSH open before anything else changes. */
const allowSshFirst = (server: NxServer) =>
  `command -v ufw >/dev/null || fail "UFW is not installed. Install it from Server Setup."
$SUDO ufw allow ${server.sshPort || 22}/tcp >/dev/null || fail "Could not keep the SSH port open, so nothing was changed"`;

export async function applyFirewallRule(rule: NxFirewallRule): Promise<void> {
  await onServer(rule.serverId, async (session, server) => {
    if (wouldBlockSsh(rule, server.sshPort || 22)) throw new Error('This rule would block SSH access');
    await runScript(session, `${allowSshFirst(server)}\n$SUDO ufw ${ufwRule(rule)} 2>&1`);
  });
}

export async function removeFirewallRule(rule: NxFirewallRule): Promise<void> {
  await onServer(rule.serverId, async (session, server) => {
    if (rule.action !== 'deny' && !wouldKeepSsh(rule, server)) {
      throw new Error('This rule keeps SSH open, so it cannot be removed');
    }
    await runScript(session, `$SUDO ufw delete ${ufwRule(rule)} 2>&1`);
  });
}

function wouldKeepSsh(rule: NxFirewallRule, server: NxServer): boolean {
  const [from, to] = portRange(rule.port);
  const sshPort = server.sshPort || 22;
  return rule.protocol === 'udp' || rule.port === 'any' || sshPort < from || sshPort > to;
}

export async function firewallStatus(serverId: string): Promise<string> {
  return onServer(serverId, async (s) => (await runScript(s, '$SUDO ufw status verbose 2>&1')).stdout.trim());
}

/** Turning UFW on keeps SSH and the web ports open. */
export async function setFirewallEnabled(serverId: string, enabled: boolean): Promise<string> {
  return onServer(serverId, async (session, server) => {
    const change = enabled
      ? `${allowSshFirst(server)}\n$SUDO ufw allow 80/tcp >/dev/null; $SUDO ufw allow 443/tcp >/dev/null\n$SUDO ufw --force enable 2>&1`
      : '$SUDO ufw disable 2>&1';
    return (await runScript(session, `${change}\n$SUDO ufw status verbose 2>&1`)).stdout.trim();
  });
}

// ---------------------------------------------------------------- SSL

/** Regenerates the app's site config so it uses the certificate, then reloads the web server. */
async function useCertificate(session: SshSession, app: NxApplication, certDir: string): Promise<void> {
  const kind = sh.appKind(app);
  const probe = await session.script(sh.webProbeScript(app), { timeoutMs: MINUTE });
  const phpSocket = probe.stdout.match(/^NX_PHP:(.+)$/m)?.[1].trim();
  const config = sh.vhostFor(app, kind, sh.appBaseDir(app), { phpSocket, certDir });
  for (const script of [sh.installVhostScript(app, config), sh.reloadWebServerScript(app.webServer)]) {
    await runScript(session, script);
  }
}

export async function issueCertificate(cert: NxSslCertificate): Promise<void> {
  const email = process.env.LETSENCRYPT_EMAIL;
  if (!email) throw new Error('Set LETSENCRYPT_EMAIL in the environment. Let’s Encrypt sends expiry warnings to it.');
  const domain = assertSafeDomain(cert.domain);
  if (domain.startsWith('*.')) throw new Error('Wildcard certificates need DNS validation, which is not supported here');
  const app = cert.applicationId
    ? await repos.applications.getById(cert.applicationId)
    : await repos.applications.findOne({ domain, serverId: cert.serverId });
  const managed = Boolean(app?.currentReleaseId && app.domain === domain && app.webServer !== 'none');

  await onServer(cert.serverId, async (session) => {
    await runScript(
      session,
      [
        'command -v certbot >/dev/null || fail "Certbot is not installed. Install it from Server Setup."',
        'if systemctl is-active --quiet nginx; then PLUGIN=nginx; elif systemctl is-active --quiet apache2; then PLUGIN=apache; else fail "Neither Apache nor Nginx is running"; fi',
        '$SUDO mkdir -p /etc/letsencrypt/renewal-hooks/deploy',
        `${sh.writeFile(
          '/etc/letsencrypt/renewal-hooks/deploy/nexdeploy-reload',
          '#!/bin/sh\nfor s in apache2 nginx; do systemctl is-active --quiet "$s" && systemctl reload "$s"; done\nexit 0\n',
          '755',
          true
        )} || fail "Could not install the renewal hook"`,
        `$SUDO certbot certonly --$PLUGIN --non-interactive --agree-tos --keep-until-expiring -m ${q(email)} -d ${q(domain)} 2>&1`,
      ].join('\n'),
      5 * MINUTE
    );
    if (app && managed) await useCertificate(session, app, `/etc/letsencrypt/live/${domain}`);
  });
}

const DAY_MS = 86_400_000;
export function certStatus(expiresAt: string): NxSslCertificate['status'] {
  const left = new Date(expiresAt).getTime() - Date.now();
  return left <= 0 ? 'expired' : left < 14 * DAY_MS ? 'expiring' : 'active';
}

/** Reads the real expiry dates from the server and stores them, adding certificates found there. */
export async function syncCertificates(serverId: string): Promise<number> {
  const found = await onServer(serverId, async (session) => {
    const res = await runScript(
      session,
      [
        'for c in $($SUDO sh -c "ls -d /etc/letsencrypt/live/*/ 2>/dev/null"); do',
        '  E=$($SUDO openssl x509 -enddate -noout -in "${c}fullchain.pem" 2>/dev/null | cut -d= -f2)',
        '  [ -z "$E" ] || echo "$(basename "$c")|$(date -ud "$E" +%Y-%m-%dT%H:%M:%SZ)|$c"',
        'done; true',
      ].join('\n')
    );
    return res.stdout.trim().split('\n').filter(Boolean).map((l) => l.split('|'));
  });
  const now = new Date().toISOString();
  for (const [domain, expiresAt, dir] of found) {
    await repos.sslCertificates.upsert(
      { domain, serverId },
      {
        id: genId('ssl'),
        orgId: DEFAULT_ORG_ID,
        domain,
        serverId,
        issuer: "Let's Encrypt",
        challengeType: 'http-01',
        wildcard: false,
        autoRenew: true,
        certPath: dir.replace(/\/$/, ''),
        status: certStatus(expiresAt),
        expiresAt,
        lastError: undefined,
        lastCheckedAt: now,
        createdAt: now,
      }
    );
  }
  return found.length;
}

// ---------------------------------------------------------------- files

/** Directories the admin file manager may open. Anything else on the server is out of reach. */
export const FILE_ROOTS = ['/var/www', '/opt', '/srv', '/home', '/etc/nginx', '/etc/apache2', '/var/log'];

export function assertFileRoot(root: unknown): string {
  if (!FILE_ROOTS.includes(root as string)) throw new Error(`Choose one of these folders: ${FILE_ROOTS.join(', ')}`);
  return root as string;
}
const MAX_EDIT_BYTES = 1024 * 1024;

const promised = <T>(fn: (cb: (err: any, value?: T) => void) => void) =>
  new Promise<T>((resolve, reject) => fn((err, value) => (err ? reject(friendlySftpError(err)) : resolve(value as T))));

function friendlySftpError(err: any): Error {
  const text = { 2: 'The file or folder does not exist', 3: 'Permission denied for this SSH user' }[err?.code as 2 | 3];
  return text ? Object.assign(new Error(text), { code: err.code }) : err;
}

/** Resolves links, so a symbolic link inside a root cannot lead outside of it. */
async function safeRemote(sftp: SFTPWrapper, root: string, requested: string, mustExist = true): Promise<string> {
  if (root === '/' || path.posix.normalize(root) !== root) throw new Error('This folder cannot be opened');
  const full = resolveSafeRemotePath(root, requested);
  const existing = mustExist ? full : path.posix.dirname(full);
  const real = await promised<string>((cb) => sftp.realpath(existing, cb));
  const realRoot = await promised<string>((cb) => sftp.realpath(root, cb));
  if (real !== realRoot && !real.startsWith(`${realRoot}/`)) throw new Error('This link points outside the allowed folder');
  return mustExist ? real : path.posix.join(real, path.posix.basename(full));
}

async function withFiles<T>(serverId: string, fn: (sftp: SFTPWrapper) => Promise<T>): Promise<T> {
  return onServer(serverId, async (session) => fn(await session.sftp()));
}

export async function listFiles(serverId: string, root: string, dir: string) {
  return withFiles(serverId, async (sftp) => {
    const real = await safeRemote(sftp, root, dir);
    const entries = await promised<FileEntryWithStats[]>((cb) => sftp.readdir(real, cb));
    return entries
      .map((f) => ({
        name: f.filename,
        isDirectory: f.attrs.isDirectory(),
        isLink: f.attrs.isSymbolicLink(),
        size: f.attrs.size,
        mtime: new Date(f.attrs.mtime * 1000).toISOString(),
        permissions: f.longname.slice(0, 10),
      }))
      .sort((a, b) => Number(b.isDirectory) - Number(a.isDirectory) || a.name.localeCompare(b.name));
  });
}

export async function readTextFile(serverId: string, root: string, file: string): Promise<string> {
  return withFiles(serverId, async (sftp) => {
    const real = await safeRemote(sftp, root, file);
    const stats = await promised<Stats>((cb) => sftp.stat(real, cb));
    if (!stats.isFile()) throw new Error('This is not a regular file');
    if (stats.size > MAX_EDIT_BYTES) throw new Error('The file is larger than 1 MB. Download it instead.');
    const data = await promised<Buffer>((cb) => sftp.readFile(real, cb as any));
    if (data.includes(0)) throw new Error('This is a binary file. Download it instead.');
    return data.toString('utf8');
  });
}

/** Writes through a temporary file, so a broken connection never leaves half a file behind. */
export async function writeRemoteFile(serverId: string, root: string, file: string, data: Buffer): Promise<void> {
  await withFiles(serverId, async (sftp) => {
    let target = await safeRemote(sftp, root, file, false);
    const existing = await promised<Stats>((cb) => sftp.lstat(target, cb)).catch(() => null);
    if (existing?.isDirectory()) throw new Error('A folder with this name already exists');
    if (existing?.isSymbolicLink()) target = await safeRemote(sftp, root, file);
    const mode = existing ? (await promised<Stats>((cb) => sftp.stat(target, cb))).mode & 0o777 : 0o644;
    const tmp = `${target}.nxtmp`;
    try {
      await promised<void>((cb) => sftp.writeFile(tmp, data, { mode }, cb));
      if (existing) await promised<void>((cb) => sftp.ext_openssh_rename(tmp, target, cb));
      else await promised<void>((cb) => sftp.rename(tmp, target, cb));
    } catch (err) {
      await promised<void>((cb) => sftp.unlink(tmp, cb)).catch(() => {});
      throw err;
    }
  });
}

export async function makeRemoteDir(serverId: string, root: string, dir: string): Promise<void> {
  await withFiles(serverId, async (sftp) => {
    const target = await safeRemote(sftp, root, dir, false);
    await promised<void>((cb) => sftp.mkdir(target, cb));
  });
}

export async function renameRemote(serverId: string, root: string, from: string, to: string): Promise<void> {
  await withFiles(serverId, async (sftp) => {
    const source = await safeRemote(sftp, root, from, false);
    const target = await safeRemote(sftp, root, to, false);
    if (source === root) throw new Error('The top folder cannot be renamed');
    if (await promised<Stats>((cb) => sftp.lstat(target, cb)).catch(() => null)) throw new Error('The new name is already in use');
    await promised<void>((cb) => sftp.rename(source, target, cb));
  });
}

/** Deletes a file or an empty folder. A folder with content is refused. */
export async function deleteRemote(serverId: string, root: string, file: string): Promise<void> {
  await withFiles(serverId, async (sftp) => {
    if (resolveSafeRemotePath(root, file) === root) throw new Error('The top folder cannot be deleted');
    const target = await safeRemote(sftp, root, file, false);
    const stats = await promised<Stats>((cb) => sftp.lstat(target, cb));
    if (!stats.isDirectory()) return promised<void>((cb) => sftp.unlink(target, cb));
    if ((await promised<FileEntryWithStats[]>((cb) => sftp.readdir(target, cb))).length > 0) {
      throw new Error('The folder is not empty. Delete its content first.');
    }
    await promised<void>((cb) => sftp.rmdir(target, cb));
  });
}

/** Streams a file and closes the SSH connection when the stream ends. */
async function openRemoteStream(
  serverId: string | undefined,
  resolve: (sftp: SFTPWrapper) => Promise<string>
): Promise<{ stream: Readable; size: number; name: string }> {
  const { server, cred } = await getServerAccess(serverId);
  const session = await SshSession.open(server, cred);
  try {
    const sftp = await session.sftp();
    const real = await resolve(sftp);
    const stats = await promised<Stats>((cb) => sftp.stat(real, cb));
    if (!stats.isFile()) throw new Error('Only files can be downloaded');
    const stream = sftp.createReadStream(real) as unknown as Readable;
    stream.once('close', () => session.close());
    stream.once('error', () => session.close());
    return { stream, size: stats.size, name: path.posix.basename(real) };
  } catch (err) {
    session.close();
    throw err;
  }
}

export const downloadRemote = (serverId: string, root: string, file: string) =>
  openRemoteStream(serverId, (sftp) => safeRemote(sftp, root, file));

// ---------------------------------------------------------------- backups

const BACKUP_DIR = '/var/backups/nexdeploy';

function dumpCommand(conn: NxDbConnection): { command: string; extension: string } {
  const value = (type: 'host' | 'port' | 'user' | 'password' | 'database') => bindingValue(conn, type);
  const name = value('database');
  if (!name && conn.engine !== 'redis') throw new Error('Set a database name on this connection first');
  if (conn.engine === 'postgresql' || conn.engine === 'supabase') {
    return {
      extension: 'dump',
      command: `command -v pg_dump >/dev/null || fail "pg_dump is not installed on this server"
PGPASSWORD=${q(value('password'))} pg_dump -Fc -w -h ${q(value('host'))} -p ${q(value('port'))} -U ${q(value('user'))} -d ${q(name)}`,
    };
  }
  if (conn.engine === 'mysql' || conn.engine === 'mariadb') {
    return {
      extension: 'sql.gz',
      command: `D=$(command -v mariadb-dump || command -v mysqldump) || fail "mysqldump is not installed on this server"
MYSQL_PWD=${q(value('password'))} "$D" --single-transaction --routines --triggers -h ${q(value('host'))} -P ${q(value('port'))} -u ${q(value('user'))} ${q(name)} | gzip`,
    };
  }
  if (conn.engine === 'mongodb') {
    return {
      extension: 'archive.gz',
      command: `command -v mongodump >/dev/null || fail "mongodump is not installed on this server"
CFG=$(mktemp) && chmod 600 "$CFG" && printf 'uri: %s\\n' ${q(JSON.stringify(bindingValue(conn, 'uri')))} > "$CFG"
mongodump --quiet --config="$CFG" --db=${q(name)} --archive --gzip; rc=$?; rm -f "$CFG"; [ "$rc" = 0 ]`,
    };
  }
  throw new Error('Redis backups are not supported. Redis saves its own snapshot on the server.');
}

/** Creates the archive on the server and records its size and checksum. */
export async function createBackup(backup: NxBackup): Promise<NxBackup> {
  let producer: string;
  let extension = 'tar.gz';
  if (backup.type === 'application') {
    const app = await repos.applications.getById(backup.targetId || '');
    if (!app) throw new Error('The application no longer exists');
    const dir = app.currentReleaseId ? sh.appBaseDir(app) : assertSafeConfigPath(app.websitePath, 'Website path');
    producer = app.currentReleaseId
      ? `cd ${q(dir)} && $SUDO tar -czhf - --exclude=node_modules current shared env`
      : `cd ${q(dir)} && $SUDO tar -czf - --exclude=node_modules .`;
  } else if (backup.type === 'database') {
    const conn = await repos.dbConnections.getById(backup.targetId || '');
    if (!conn) throw new Error('The database connection no longer exists');
    ({ command: producer, extension } = dumpCommand(conn));
  } else if (backup.type === 'web_config') {
    producer = `cd /etc && $SUDO tar -czf - $(ls -d apache2 nginx letsencrypt 2>/dev/null)`;
  } else {
    throw new Error('This backup type is not supported');
  }

  const file = `${BACKUP_DIR}/${backup.id}.${extension}`;
  const res = await onServer(backup.serverId, (session) =>
    runScript(
      session,
      [
        // The SSH user owns the folder, so it can download archives. Nobody else can read them.
        `$SUDO mkdir -p ${BACKUP_DIR} && $SUDO chown "$(id -un)": ${BACKUP_DIR} && $SUDO chmod 700 ${BACKUP_DIR} || fail "Could not create ${BACKUP_DIR}"`,
        'umask 077',
        `if ! { ${producer}\n} > ${q(file)}; then rm -f ${q(file)}; fail "The backup command failed"; fi`,
        `[ -s ${q(file)} ] || { rm -f ${q(file)}; fail "The backup is empty"; }`,
        `echo "NX_BACKUP:$(stat -c %s ${q(file)}) $(sha256sum ${q(file)} | cut -d' ' -f1)"`,
      ].join('\n'),
      30 * MINUTE
    )
  );
  const [size, checksum] = (res.stdout.match(/^NX_BACKUP:(.*)$/m)?.[1] || '').split(' ');
  return (await repos.backups.updateById(backup.id, {
    status: 'completed',
    remotePath: file,
    storageLocation: file,
    sizeBytes: Number(size),
    checksum,
    notes: undefined,
  })) as NxBackup;
}

function backupPath(backup: NxBackup): string {
  if (!backup.remotePath?.startsWith(`${BACKUP_DIR}/${backup.id}.`)) throw new Error('This backup has no file on the server');
  return backup.remotePath;
}

export const downloadBackup = (backup: NxBackup) => openRemoteStream(backup.serverId, async () => backupPath(backup));

/** Replaces the content of a database with a backup. A fresh backup of the current content comes first. */
export async function restoreBackup(backup: NxBackup): Promise<void> {
  const conn = backup.type === 'database' ? await repos.dbConnections.getById(backup.targetId || '') : null;
  if (!conn) throw new Error('Only database backups of an existing connection can be restored');
  const file = q(backupPath(backup));
  const value = (type: 'host' | 'port' | 'user' | 'password' | 'database') => q(bindingValue(conn, type));
  let command: string;
  if (conn.engine === 'postgresql' || conn.engine === 'supabase') {
    command = `PGPASSWORD=${value('password')} pg_restore --clean --if-exists --no-owner --single-transaction -w -h ${value('host')} -p ${value('port')} -U ${value('user')} -d ${value('database')} ${file}`;
  } else if (conn.engine === 'mongodb') {
    command = `CFG=$(mktemp) && chmod 600 "$CFG" && printf 'uri: %s\\n' ${q(JSON.stringify(bindingValue(conn, 'uri')))} > "$CFG"
mongorestore --quiet --config="$CFG" --drop --nsInclude=${q(`${bindingValue(conn, 'database')}.*`)} --archive=${file} --gzip; rc=$?; rm -f "$CFG"; [ "$rc" = 0 ]`;
  } else {
    command = `M=$(command -v mariadb || command -v mysql) || fail "The mysql client is not installed on this server"
gunzip -c ${file} | MYSQL_PWD=${value('password')} "$M" -h ${value('host')} -P ${value('port')} -u ${value('user')} ${value('database')}`;
  }
  const safety = await repos.backups.insert(newBackup({ ...backup, notes: `Taken before restoring ${backup.id}` }));
  try {
    await createBackup(safety);
  } catch (err: any) {
    await repos.backups.updateById(safety.id, { status: 'failed', notes: err.message });
    throw new Error(`Nothing was restored, because the safety backup failed: ${err.message}`);
  }
  await onServer(backup.serverId, (s) =>
    runScript(
      s,
      `[ "$(sha256sum ${file} | cut -d' ' -f1)" = ${q(backup.checksum || '')} ] || fail "The backup file is damaged"\n${command}`,
      30 * MINUTE
    )
  );
  await repos.backups.updateById(backup.id, { status: 'verified', notes: `Restored ${new Date().toISOString()}` });
}

export function newBackup(
  p: Pick<NxBackup, 'type' | 'targetName'> & Partial<Pick<NxBackup, 'targetId' | 'serverId' | 'notes'>>
): NxBackup {
  return {
    id: genId('bak'),
    orgId: DEFAULT_ORG_ID,
    type: p.type,
    targetId: p.targetId,
    targetName: p.targetName,
    serverId: p.serverId,
    storageLocation: BACKUP_DIR,
    encrypted: false,
    status: 'pending',
    notes: p.notes,
    createdAt: new Date().toISOString(),
  };
}

export async function deleteBackup(backup: NxBackup): Promise<void> {
  if (backup.remotePath) {
    await onServer(backup.serverId, (s) => runScript(s, `rm -f ${q(backupPath(backup))}`));
  }
  await repos.backups.deleteById(backup.id);
}

// ---------------------------------------------------------------- app control and metrics

export async function controlApp(app: NxApplication, action: 'start' | 'stop' | 'restart'): Promise<NxApplication> {
  const kind = sh.appKind(app);
  if (!sh.usesPort(kind)) throw new Error('Static and PHP sites have no process of their own. Reload the web server instead.');
  if (!app.currentReleaseId && !app.pm2Name) throw new Error('Deploy this app first');
  const res = await runAsAppUser(app, sh.processControlScript(app, kind, action));
  if (res.code !== 0) throw new Error((res.stderr || res.stdout).trim().split('\n').pop() || `Could not ${action} the app`);
  return (await repos.applications.updateById(app.id, {
    status: action === 'stop' ? 'stopped' : 'running',
    updatedAt: new Date().toISOString(),
  })) as NxApplication;
}

export async function setAppSuspended(app: NxApplication, suspended: boolean): Promise<NxApplication> {
  if (!app.currentReleaseId) throw new Error('Only apps that NexDeploy deployed can be suspended');
  const kind = sh.appKind(app);
  if (sh.usesPort(kind)) await controlApp(app, suspended ? 'stop' : 'start');
  if (app.domain && app.webServer !== 'none') {
    await onServer(app.serverId, async (s) => {
      await runScript(s, sh.toggleSiteScript(app, !suspended));
      await runScript(s, sh.reloadWebServerScript(app.webServer));
    });
  }
  return (await repos.applications.updateById(app.id, {
    status: suspended ? 'suspended' : 'running',
    updatedAt: new Date().toISOString(),
  })) as NxApplication;
}

/** Stops the app and removes its site from the server. Its files stay there. */
export async function removeAppFromServer(app: NxApplication): Promise<void> {
  if (!app.currentReleaseId) return;
  const kind = sh.appKind(app);
  if (app.domain && app.webServer !== 'none') await onServer(app.serverId, (s) => runScript(s, sh.removeSiteScript(app)));
  const res = await runAsAppUser(app, sh.undoFirstStartScript(app, kind, sh.appBaseDir(app)));
  if (res.code !== 0) throw new Error(res.stderr.trim() || 'The app could not be stopped');
}

export async function appLogs(app: NxApplication, lines = 200): Promise<string> {
  const res = await runAsAppUser(app, sh.processLogsScript(app, sh.appKind(app), lines));
  return res.stdout.slice(-100_000);
}

const METRICS_SCRIPT = [
  "cpu() { awk '/^cpu /{print $2+$3+$4+$6+$7+$8, $2+$3+$4+$5+$6+$7+$8}' /proc/stat; }",
  'A=$(cpu); sleep 1; B=$(cpu)',
  `echo "$A $B" | awk '{d=$4-$2; printf "CPU:%.1f\\n", d>0 ? ($3-$1)*100/d : 0}'`,
  `free -m | awk 'NR==2{print "RAM:" $2 " " ($2-$7)}'`,
  `df -Pm / | awk 'NR==2{print "DISK:" $2 " " $3}'`,
  'echo "CORES:$(nproc)"',
  'echo "UP:$(uptime -p 2>/dev/null || uptime)"',
].join('\n');

/** Measures a server and stores the sample. Throws when the server cannot be reached. */
export async function collectServerMetrics(serverId: string): Promise<void> {
  const res = await onServer(serverId, (s) => runScript(s, METRICS_SCRIPT, 30_000));
  const read = (key: string) => res.stdout.match(new RegExp(`^${key}:(.*)$`, 'm'))?.[1] || '';
  const [ramTotalMb, ramUsedMb] = read('RAM').split(' ').map(Number);
  const [diskTotal, diskUsed] = read('DISK').split(' ').map((n) => Math.round(Number(n) / 102.4) / 10);
  const now = new Date();
  await repos.resourceMetrics.insert({
    id: genId('met'),
    targetType: 'server',
    targetId: serverId,
    cpuPercent: Number(read('CPU')),
    ramUsedMb,
    ramTotalMb,
    diskUsedGb: diskUsed,
    diskTotalGb: diskTotal,
    ts: now.toISOString(),
    tsDate: now,
  });
  await repos.servers.updateById(serverId, {
    cpuCores: Number(read('CORES')) || undefined,
    ramTotalMb,
    ramUsedMb,
    diskTotalGb: diskTotal,
    diskUsedGb: diskUsed,
    uptimeText: read('UP'),
  });
}
