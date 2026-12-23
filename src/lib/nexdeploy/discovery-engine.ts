import { withSession } from './ssh-engine';
import { prelude } from './deploy-scripts';
import type { NxServer, NxServerCredential, NxServerInventory } from './types';
import { genId } from '../mongo/base-repo';

/**
 * Pure read-only discovery bash script — NEVER modifies, writes, or restarts anything.
 */
const READONLY_DISCOVERY_SCRIPT = `
set +e
echo "===OS==="
if [ -f /etc/os-release ]; then cat /etc/os-release; fi
echo "===CPU==="
nproc 2>/dev/null || echo 1
echo "===MEM==="
free -m 2>/dev/null | awk 'NR==2{print $2,$3}'
echo "===DISK==="
df -BG / 2>/dev/null | awk 'NR==2{print $2,$3}'
echo "===UPTIME==="
uptime -p 2>/dev/null || uptime
echo "===SOFTWARE==="
for bin in apache2 nginx node nvm npm yarn pnpm git pm2 certbot mysql mariadb psql mongod redis-server php composer docker ufw; do
  if command -v "$bin" >/dev/null 2>&1; then
    VER=$("$bin" --version 2>&1 | head -n 1 | tr '\\n' ' ')
    echo "FOUND:$bin:$VER"
  else
    echo "MISS:$bin"
  fi
done
echo "===DIRS==="
for d in /var/www /opt /srv; do
  if [ -d "$d" ]; then
    find "$d" -maxdepth 2 -mindepth 1 -type d 2>/dev/null | head -n 80
  fi
done
echo "===PORTS==="
ss -tulpn 2>/dev/null | awk 'NR>1{print $1"|" $5"|"$7}' | head -n 80
echo "===PM2==="
if command -v pm2 >/dev/null 2>&1; then pm2 jlist 2>/dev/null || echo "[]"; else echo "[]"; fi
echo "===APACHE_VHOSTS==="
if [ -d /etc/apache2/sites-enabled ]; then
  for f in /etc/apache2/sites-enabled/*.conf; do
    [ -f "$f" ] && echo "FILE:$f" && grep -E "ServerName|DocumentRoot|ProxyPass " "$f" 2>/dev/null | head -n 20
  done
fi
echo "===NGINX_VHOSTS==="
if [ -d /etc/nginx/sites-enabled ]; then
  for f in /etc/nginx/sites-enabled/*; do
    [ -f "$f" ] && echo "FILE:$f" && grep -E "server_name|root |proxy_pass" "$f" 2>/dev/null | head -n 20
  done
fi
echo "===SSL==="
if [ -d /etc/letsencrypt/live ]; then
  for d in /etc/letsencrypt/live/*; do
    [ -d "$d" ] && [ -f "$d/cert.pem" ] && echo "CERT:$(basename "$d")|$d/cert.pem|$(openssl x509 -enddate -noout -in "$d/cert.pem" 2>/dev/null | cut -d= -f2)"
  done
fi
echo "===DBS==="
for svc in postgresql mysql mariadb mongod redis-server; do
  if systemctl is-active --quiet "$svc" 2>/dev/null; then echo "DB_ON:$svc"; else echo "DB_OFF:$svc"; fi
done
`.trim();

function splitSections(raw: string): Record<string, string> {
  const sections: Record<string, string> = {};
  const re = /===([A-Z0-9_]+)===/g;
  const matches: Array<{ name: string; start: number; end: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw)) !== null) {
    matches.push({ name: m[1], start: m.index + m[0].length, end: raw.length });
  }
  for (let i = 0; i < matches.length; i++) {
    const end = i + 1 < matches.length ? raw.lastIndexOf(`===${matches[i + 1].name}===`) : raw.length;
    sections[matches[i].name] = raw.slice(matches[i].start, end).trim();
  }
  return sections;
}

export async function runReadOnlyServerDiscovery(
  server: NxServer,
  cred: NxServerCredential
): Promise<NxServerInventory> {
  // The prelude finds Node and PM2 when they were installed through NVM.
  const res = await withSession(server, cred, (s) =>
    s.script(`${prelude()}\n${READONLY_DISCOVERY_SCRIPT}`, { timeoutMs: 60_000 })
  );
  if (!res.stdout.includes('===DBS===')) {
    throw new Error(`The scan did not finish: ${res.stderr.trim().split('\n').pop() || 'no output'}`);
  }
  const sec = splitSections(res.stdout);

  const osInfo: Record<string, any> = {};
  (sec.OS || '').split('\n').forEach((line) => {
    const idx = line.indexOf('=');
    if (idx > 0) {
      osInfo[line.slice(0, idx).trim()] = line.slice(idx + 1).trim().replace(/^"|"$/g, '');
    }
  });

  const [ramTotalMb, ramUsedMb] = (sec.MEM || '').split(/\s+/).map((n) => parseInt(n, 10) || 0);
  const [diskTotalRaw, diskUsedRaw] = (sec.DISK || '').split(/\s+/);
  osInfo.cpuCores = parseInt(sec.CPU || '1', 10) || 1;
  osInfo.ramTotalMb = ramTotalMb || 0;
  osInfo.ramUsedMb = ramUsedMb || 0;
  osInfo.diskTotalGb = parseInt((diskTotalRaw || '0').replace(/\D/g, ''), 10) || 0;
  osInfo.diskUsedGb = parseInt((diskUsedRaw || '0').replace(/\D/g, ''), 10) || 0;
  osInfo.uptime = (sec.UPTIME || '').trim();

  const software = (sec.SOFTWARE || '')
    .split('\n')
    .filter(Boolean)
    .map((line) => {
      if (line.startsWith('FOUND:')) {
        const rest = line.slice(6);
        const i = rest.indexOf(':');
        return { name: rest.slice(0, i), installed: true, version: rest.slice(i + 1).trim().slice(0, 80) };
      }
      if (line.startsWith('MISS:')) {
        return { name: line.slice(5).trim(), installed: false };
      }
      return null;
    })
    .filter(Boolean) as NxServerInventory['software'];

  const directories = (sec.DIRS || '').split('\n').map((s) => s.trim()).filter((s) => s.startsWith('/'));

  const listeningPorts: NxServerInventory['listeningPorts'] = [];
  const portByPid = new Map<number, number>();
  for (const line of (sec.PORTS || '').split('\n')) {
    const [proto, localAddr, proc] = line.split('|');
    if (!localAddr) continue;
    const portMatch = localAddr.match(/:(\d+)$/);
    if (!portMatch) continue;
    const port = parseInt(portMatch[1], 10);
    const bind = localAddr.slice(0, localAddr.lastIndexOf(':')) || '*';
    const procName = (proc || '').match(/"([^"]+)"/)?.[1] || 'unknown';
    const pid = Number((proc || '').match(/pid=(\d+)/)?.[1]);
    if (pid) portByPid.set(pid, port);
    if (!listeningPorts.some((p) => p.port === port && p.protocol === proto)) {
      listeningPorts.push({ port, protocol: proto || 'tcp', process: procName, bind });
    }
  }

  let pm2Processes: NxServerInventory['pm2Processes'] = [];
  const pm2ByPort = new Map<number, string>();
  try {
    const parsed = JSON.parse(sec.PM2 || '[]');
    if (Array.isArray(parsed)) {
      for (const p of parsed) {
        const port = portByPid.get(p.pid);
        if (port) pm2ByPort.set(port, String(p.name));
      }
      pm2Processes = parsed.map((p: any) => ({
        name: String(p.name || 'unnamed'),
        pm_id: p.pm_id,
        status: String(p.pm2_env?.status || 'unknown'),
        cpu: p.monit?.cpu ?? 0,
        memoryMb: p.monit?.memory ? Math.round(p.monit.memory / (1024 * 1024)) : 0,
        restarts: p.pm2_env?.restart_time ?? 0,
        script: p.pm2_env?.pm_exec_path,
      }));
    }
  } catch {}

  const parseVhosts = (block: string, type: 'apache' | 'nginx') => {
    const vhosts: NxServerInventory['webVhosts'] = [];
    let current: NxServerInventory['webVhosts'][number] | null = null;
    for (const line of (block || '').split('\n')) {
      const t = line.trim();
      if (t.startsWith('FILE:')) {
        if (current) vhosts.push(current);
        current = { server: type, file: t.slice(5).trim() };
      } else if (current) {
        const domainM = t.match(/(?:ServerName|server_name)\s+([^\s;]+)/i);
        if (domainM) current.domain = domainM[1];
        const rootM = t.match(/(?:DocumentRoot|root)\s+([^\s;]+)/i);
        if (rootM) current.documentRoot = rootM[1];
        const proxyM = t.match(/(?:ProxyPass\s+\/\s+|proxy_pass\s+)([^\s;]+)/i);
        if (proxyM) current.proxyPass = proxyM[1];
      }
    }
    if (current) vhosts.push(current);
    return vhosts;
  };

  const webVhosts = [
    ...parseVhosts(sec.APACHE_VHOSTS || '', 'apache'),
    ...parseVhosts(sec.NGINX_VHOSTS || '', 'nginx'),
  ];

  const sslCerts: NxServerInventory['sslCerts'] = [];
  for (const line of (sec.SSL || '').split('\n')) {
    if (!line.startsWith('CERT:')) continue;
    const [domain, certPath, expiresAt] = line.slice(5).split('|');
    if (domain) sslCerts.push({ domain, path: certPath || '', expiresAt: expiresAt?.trim() });
  }

  const dbDefaultPorts: Record<string, number> = {
    postgresql: 5432,
    mysql: 3306,
    mariadb: 3306,
    mongod: 27017,
    'redis-server': 6379,
  };
  const databases: NxServerInventory['databases'] = [];
  for (const line of (sec.DBS || '').split('\n')) {
    const m = line.match(/^DB_(ON|OFF):(.+)$/);
    if (m) {
      databases.push({
        engine: m[2] === 'mongod' ? 'mongodb' : m[2] === 'redis-server' ? 'redis' : m[2],
        running: m[1] === 'ON',
        port: dbDefaultPorts[m[2]],
      });
    }
  }

  // Sites whose file starts with nx- were created by NexDeploy and need no import.
  const suggestions: NxServerInventory['suggestions'] = webVhosts
    .filter((v) => v.domain && v.domain !== '_' && !v.file.split('/').pop()!.startsWith('nx-'))
    .map((v) => {
      const portMatch = v.proxyPass?.match(/:(\d+)/);
      const port = portMatch ? parseInt(portMatch[1], 10) : undefined;
      return {
        suggestedName: v.domain!.replace(/\./g, '-'),
        domain: v.domain,
        documentRoot: v.documentRoot,
        port,
        pm2Name: port ? pm2ByPort.get(port) : undefined,
        webServer: v.server,
        framework: port ? 'nodejs' : 'static',
      };
    });

  return {
    id: genId('inv'),
    serverId: server.id,
    orgId: server.orgId,
    scannedAt: new Date().toISOString(),
    osInfo,
    software,
    directories,
    listeningPorts,
    webVhosts,
    pm2Processes,
    sslCerts,
    databases,
    suggestions,
  };
}
