import { repos, DEFAULT_ORG_ID, genId } from '../mongo/repositories';
import { assertSafePort } from './ssh-engine';
import type { NxPortReservation } from './types';

const FIRST_PORT = 4001;
const LAST_PORT = 4999;

export class PortConflictError extends Error {}

/**
 * Reserves a loopback port on a server. The unique index on {serverId, port} decides races.
 * `busy` lists ports that something already listens on.
 */
export async function reservePort(params: {
  serverId: string;
  applicationId?: string;
  label: string;
  port?: number;
  busy?: Iterable<number>;
  source?: NxPortReservation['source'];
}): Promise<number> {
  const { serverId, applicationId, label } = params;
  const tryReserve = async (port: number, source: NxPortReservation['source']): Promise<boolean> => {
    try {
      await repos.portReservations.insert({
        id: genId('prt'),
        orgId: DEFAULT_ORG_ID,
        serverId,
        port,
        protocol: 'tcp',
        applicationId,
        label,
        bindHost: '127.0.0.1',
        source,
        createdAt: new Date().toISOString(),
      });
      return true;
    } catch (err: any) {
      if (err?.code === 11000) return false;
      throw err;
    }
  };

  if (params.port) {
    const port = assertSafePort(params.port);
    if (await tryReserve(port, params.source || 'manual')) return port;
    const holder = await repos.portReservations.findOne({ serverId, port });
    if (applicationId && holder?.applicationId === applicationId) return port;
    throw new PortConflictError(`Port ${port} is already reserved for ${holder?.label || 'another app'} on this server`);
  }

  const [reserved, inventory] = await Promise.all([
    repos.portReservations.listAll({ serverId }),
    repos.serverInventory.findOne({ serverId }, undefined, { scannedAt: -1 }),
  ]);
  const used = new Set<number>([
    ...reserved.map((r) => r.port),
    ...(inventory?.listeningPorts || []).map((p) => p.port),
    ...Array.from(params.busy || []),
  ]);
  for (let port = FIRST_PORT; port <= LAST_PORT; port++) {
    if (!used.has(port) && (await tryReserve(port, 'auto'))) return port;
  }
  throw new PortConflictError(`No free port between ${FIRST_PORT} and ${LAST_PORT} on this server`);
}
