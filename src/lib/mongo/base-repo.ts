import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Filter, Document, Sort } from 'mongodb';
import { withDbFallback } from '../mongodb';
import { ensureIndexesOnce, NX_INDEX_SPECS } from './indexes';

export const DEFAULT_ORG_ID = 'org_default';

const LOCAL_STORE_DIR = path.join(process.cwd(), 'data', 'nx_fallback');

/** Where a collection lives when the database is unreachable in development. */
export interface LocalStore<T> {
  read(): T[];
  write(rows: T[]): void;
}

// A corrupt file must throw. Treating it as empty would let the next write erase it.
export function readJsonFile<T>(file: string, fallback: T): T {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf-8')) : fallback;
}

export function writeJsonFile(file: string, data: unknown): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, file);
}

function fileStore<T>(name: string): LocalStore<T> {
  const file = path.join(LOCAL_STORE_DIR, `${name}.json`);
  return { read: () => readJsonFile<T[]>(file, []), write: (rows) => writeJsonFile(file, rows) };
}
export function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

export function clampLimit(limit?: number, fallback = 50, max = 100): number {
  const n = Number(limit);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(Math.floor(n), max);
}

export function stripMongoId<T extends Record<string, any>>(doc: T | null): Omit<T, '_id'> | null {
  if (!doc) return null;
  const { _id, ...rest } = doc;
  return rest as Omit<T, '_id'>;
}

function omitUndefined<T extends Record<string, any>>(doc: T): T {
  return Object.fromEntries(Object.entries(doc).filter(([, v]) => v !== undefined)) as T;
}

/** Splits an update into $set / $unset: an explicit `undefined` means "clear this field". */
function toUpdateDoc(updates: Record<string, any>) {
  const set: Record<string, any> = {};
  const unset: Record<string, ''> = {};
  for (const [k, v] of Object.entries(updates)) {
    if (v === undefined) unset[k] = '';
    else set[k] = v;
  }
  return {
    ...(Object.keys(set).length ? { $set: set } : {}),
    ...(Object.keys(unset).length ? { $unset: unset } : {}),
  };
}

// Fields that identify a document and must survive repeated upserts.
const INSERT_ONLY_FIELDS = ['id', 'createdAt'];

/**
 * MongoDB repository with bounded pagination, safe projections, lazy index creation and a
 * development-only JSON store that is used solely when the database cannot be reached.
 */
export class NxRepo<T extends Document & { id: string }> {
  constructor(
    private readonly collectionName: string,
    private readonly local: LocalStore<T> = fileStore<T>(collectionName)
  ) {}

  private assertUniqueLocally(rows: T[], doc: T): void {
    for (const spec of NX_INDEX_SPECS[this.collectionName] || []) {
      if (!spec.unique) continue;
      const keys = Object.keys(spec.key);
      if (rows.some((r) => keys.every((k) => (r as any)[k] === (doc as any)[k]))) {
        const err: any = new Error(`E11000 duplicate key error: ${this.collectionName} ${spec.name}`);
        err.code = 11000;
        throw err;
      }
    }
  }

  async list(
    filter: Filter<T> = {},
    opts: { limit?: number; maxLimit?: number; skip?: number; sort?: Sort; projection?: Document } = {}
  ): Promise<T[]> {
    const limit = clampLimit(opts.limit, 50, opts.maxLimit || 100);
    const skip = Math.max(0, Math.floor(opts.skip || 0));
    return withDbFallback(
      async (db) => {
        await ensureIndexesOnce();
        const cursor = db
          .collection<T>(this.collectionName)
          .find(filter, { projection: { ...(opts.projection || {}), _id: 0 } });
        if (opts.sort) cursor.sort(opts.sort);
        return (await cursor.skip(skip).limit(limit).toArray()) as unknown as T[];
      },
      () => {
        const rows = this.local.read().filter((r) => matchesFilter(r, filter));
        return sortRows(rows, opts.sort).slice(skip, skip + limit);
      }
    );
  }

  /** Every matching document. Use only for sets that are naturally small, such as one app's variables. */
  async listAll(filter: Filter<T> = {}, sort?: Sort): Promise<T[]> {
    return this.list(filter, { limit: 10_000, maxLimit: 10_000, sort });
  }

  async count(filter: Filter<T> = {}): Promise<number> {
    return withDbFallback(
      (db) => db.collection<T>(this.collectionName).countDocuments(filter),
      () => this.local.read().filter((r) => matchesFilter(r, filter)).length
    );
  }

  async getById(id: string, projection?: Document): Promise<T | null> {
    if (typeof id !== 'string' || !id) return null;
    return this.findOne({ id } as Filter<T>, projection);
  }

  async findOne(filter: Filter<T>, projection?: Document, sort?: Sort): Promise<T | null> {
    return withDbFallback(
      async (db) =>
        ((await db
          .collection<T>(this.collectionName)
          .findOne(filter, { projection: { ...(projection || {}), _id: 0 }, sort })) as unknown as T) || null,
      () =>
        sortRows(
          this.local.read().filter((r) => matchesFilter(r, filter)),
          sort
        )[0] || null
    );
  }

  async insert(input: T): Promise<T> {
    const doc = omitUndefined(input);
    return withDbFallback(
      async (db) => {
        await ensureIndexesOnce();
        await db.collection(this.collectionName).insertOne({ ...doc });
        return doc;
      },
      () => {
        const all = this.local.read();
        this.assertUniqueLocally(all, doc);
        all.unshift(doc);
        this.local.write(all);
        return doc;
      }
    );
  }

  /** Creates or updates. `id` and `createdAt` are written on first insert only. */
  async upsert(filter: Filter<T>, doc: Partial<T> & { id?: string }): Promise<T> {
    const onInsert: Record<string, any> = {};
    const changes: Record<string, any> = {};
    for (const [k, v] of Object.entries(doc)) {
      if (INSERT_ONLY_FIELDS.includes(k)) {
        if (v !== undefined) onInsert[k] = v;
      } else changes[k] = v;
    }
    return withDbFallback(
      async (db) => {
        await ensureIndexesOnce();
        const update = {
          ...toUpdateDoc(changes),
          ...(Object.keys(onInsert).length ? { $setOnInsert: onInsert } : {}),
        };
        const saved = await db.collection<T>(this.collectionName).findOneAndUpdate(filter, update as any, {
          upsert: true,
          returnDocument: 'after',
          projection: { _id: 0 },
        });
        return saved as unknown as T;
      },
      () => {
        const all = this.local.read();
        const idx = all.findIndex((r) => matchesFilter(r, filter));
        if (idx >= 0) {
          all[idx] = omitUndefined({ ...all[idx], ...changes } as T);
          this.local.write(all);
          return all[idx];
        }
        const created = omitUndefined({ ...(filter as any), ...onInsert, ...changes } as T);
        all.unshift(created);
        this.local.write(all);
        return created;
      }
    );
  }

  /** Fields passed as `undefined` are removed from the document. */
  async updateById(id: string, updates: Partial<T>): Promise<T | null> {
    return this.updateOneWhere({ id } as Filter<T>, updates);
  }

  /**
   * Atomically updates the first match and returns it, or null when nothing matched.
   * Putting the expected state in `filter` makes this safe for claims and state transitions.
   */
  async updateOneWhere(
    filter: Filter<T>,
    updates: Partial<T>,
    opts: {
      sort?: Sort;
      inc?: Record<string, number>;
      /** Appends to an array field. */
      push?: Record<string, any>;
      /** Puts an item at the start of an array field. */
      unshift?: Record<string, any>;
      /** Removes array items whose id matches. */
      pullById?: Record<string, string>;
    } = {}
  ): Promise<T | null> {
    const arrayOps: Record<string, any> = {};
    if (opts.inc) arrayOps.$inc = opts.inc;
    if (opts.push) arrayOps.$push = opts.push;
    if (opts.unshift) {
      arrayOps.$push = Object.fromEntries(
        Object.entries(opts.unshift).map(([k, v]) => [k, { $each: [v], $position: 0 }])
      );
    }
    if (opts.pullById) {
      arrayOps.$pull = Object.fromEntries(Object.entries(opts.pullById).map(([k, id]) => [k, { id }]));
    }
    if (Object.keys(updates).length === 0 && Object.keys(arrayOps).length === 0) return this.findOne(filter);
    return withDbFallback(
      async (db) =>
        ((await db.collection<T>(this.collectionName).findOneAndUpdate(
          filter,
          { ...toUpdateDoc(updates), ...arrayOps } as any,
          { returnDocument: 'after', sort: opts.sort, projection: { _id: 0 } }
        )) as unknown as T) || null,
      () => {
        const all = this.local.read();
        const target = sortRows(
          all.filter((r) => matchesFilter(r, filter)),
          opts.sort
        )[0];
        if (!target) return null;
        const idx = all.indexOf(target);
        const next: any = { ...target, ...updates };
        for (const [k, n] of Object.entries(opts.inc || {})) next[k] = (Number(next[k]) || 0) + n;
        for (const [k, v] of Object.entries(opts.push || {})) next[k] = [...(next[k] || []), v];
        for (const [k, v] of Object.entries(opts.unshift || {})) next[k] = [v, ...(next[k] || [])];
        for (const [k, id] of Object.entries(opts.pullById || {})) {
          next[k] = (next[k] || []).filter((item: any) => item.id !== id);
        }
        all[idx] = omitUndefined(next);
        this.local.write(all);
        return all[idx];
      }
    );
  }

  async deleteById(id: string): Promise<boolean> {
    return (await this.deleteMany({ id } as Filter<T>)) > 0;
  }

  async deleteMany(filter: Filter<T>): Promise<number> {
    return withDbFallback(
      async (db) => (await db.collection<T>(this.collectionName).deleteMany(filter)).deletedCount || 0,
      () => {
        const all = this.local.read();
        const next = all.filter((r) => !matchesFilter(r, filter));
        if (next.length !== all.length) this.local.write(next);
        return all.length - next.length;
      }
    );
  }
}

function comparable(v: any): any {
  if (v instanceof Date) return v.getTime();
  // JSON stores dates as ISO strings; compare both sides as time values.
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return new Date(v).getTime();
  return v;
}

function sortRows<T>(rows: T[], sort?: Sort): T[] {
  if (!sort || typeof sort !== 'object' || Array.isArray(sort)) return rows;
  const keys = Object.entries(sort as Record<string, any>);
  return [...rows].sort((a: any, b: any) => {
    for (const [k, dir] of keys) {
      const x = comparable(a[k]);
      const y = comparable(b[k]);
      if (x === y) continue;
      if (x === undefined || x === null) return dir === -1 ? 1 : -1;
      if (y === undefined || y === null) return dir === -1 ? -1 : 1;
      return (x < y ? -1 : 1) * (dir === -1 ? -1 : 1);
    }
    return 0;
  });
}

const SUPPORTED_OPERATORS = ['$in', '$nin', '$ne', '$lt', '$lte', '$gt', '$gte', '$exists'];

export function matchesFilter(row: any, filter: Record<string, any>): boolean {
  return Object.entries(filter || {}).every(([k, v]) => {
    if (v === undefined) return true;
    if (k === '$or') return (v as any[]).some((f) => matchesFilter(row, f));
    if (k === '$and') return (v as any[]).every((f) => matchesFilter(row, f));
    const actual = comparable(row[k]);
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) {
      return Object.entries(v).every(([op, raw]) => {
        const expected: any = Array.isArray(raw) ? raw.map(comparable) : comparable(raw);
        switch (op) {
          case '$in':
            return expected.includes(actual) || (actual === undefined && expected.includes(null));
          case '$nin':
            return !expected.includes(actual);
          case '$ne':
            return actual !== expected;
          case '$lt':
            return actual != null && actual < expected;
          case '$lte':
            return actual != null && actual <= expected;
          case '$gt':
            return actual != null && actual > expected;
          case '$gte':
            return actual != null && actual >= expected;
          case '$exists':
            return (actual !== undefined) === expected;
          default:
            throw new Error(`Local store does not support ${op}; use one of ${SUPPORTED_OPERATORS.join(', ')}`);
        }
      });
    }
    return actual === comparable(v);
  });
}
