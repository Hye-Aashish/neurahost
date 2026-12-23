import dns from 'dns';
import http from 'http';
import https from 'https';
import net from 'net';

const PRIVATE_NETWORKS = new net.BlockList();
for (const [range, bits] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
] as const) {
  PRIVATE_NETWORKS.addSubnet(range, bits, 'ipv4');
}
for (const [range, bits] of [
  ['::', 128],
  ['::1', 128],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
] as const) {
  PRIVATE_NETWORKS.addSubnet(range, bits, 'ipv6');
}

export function isPrivateAddress(address: string): boolean {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
  const ip = mapped ? mapped[1] : address;
  const family = net.isIP(ip);
  return family === 0 || PRIVATE_NETWORKS.check(ip, family === 6 ? 'ipv6' : 'ipv4');
}

/** Rejects addresses that point inside the network. Host names are checked again when they resolve. */
export function assertSafePublicUrl(urlStr: string): URL {
  let url: URL;
  try {
    url = new URL(urlStr);
  } catch {
    throw new Error('Enter a full URL, for example https://example.com/health');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Only http and https URLs are allowed');
  if (url.username || url.password) throw new Error('URLs with a user name or password are not allowed');
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const internalName = host === 'localhost' || /\.(localhost|local|internal)$/.test(host) || !host.includes('.') && !host.includes(':');
  if (internalName || (net.isIP(host) && isPrivateAddress(host))) {
    throw new Error('Blocked: this address is internal, loopback or a cloud metadata endpoint');
  }
  return url;
}

/**
 * GET that connects only to public addresses. The check runs inside the DNS lookup used for the
 * connection, so a name cannot change its address between check and use. Redirects are not followed.
 */
export function fetchPublicStatus(urlStr: string, timeoutMs = 10_000): Promise<{ status: number; latencyMs: number }> {
  const url = assertSafePublicUrl(urlStr);
  const started = Date.now();
  const lookup: net.LookupFunction = (hostname, options, callback) => {
    dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err, '', 4);
      if (addresses.length === 0 || addresses.some((a) => isPrivateAddress(a.address))) {
        return callback(new Error('Blocked: the host name resolves to an internal address'), '', 4);
      }
      if ((options as dns.LookupAllOptions).all) return (callback as any)(null, addresses);
      callback(null, addresses[0].address, addresses[0].family);
    });
  };
  return new Promise((resolve, reject) => {
    const req = (url.protocol === 'https:' ? https : http).get(
      url,
      { lookup, headers: { 'User-Agent': 'NexDeploy-HealthCheck' } },
      (res) => {
        res.destroy();
        resolve({ status: res.statusCode || 0, latencyMs: Date.now() - started });
      }
    );
    const timer = setTimeout(() => req.destroy(new Error(`No response within ${timeoutMs / 1000}s`)), timeoutMs);
    req.on('error', reject);
    req.on('close', () => clearTimeout(timer));
  });
}
