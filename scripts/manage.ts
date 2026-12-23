/**
 * Maintenance commands. They use the same settings and code as the website.
 *   npm run db:indexes                                  create all MongoDB indexes
 *   npm run db:import                                   copy data/*.json into MongoDB (never overwrites)
 *   npm run admin:set-password -- you@example.com       new password for a login; creates an admin if missing
 *                                                       (set NEW_PASSWORD to choose it yourself)
 */
import fs from 'fs';
import path from 'path';
import { loadEnvConfig } from '@next/env';

// Only these are real dates, for automatic expiry. Business dates such as expiryDate stay text.
const TTL_FIELDS = ['expiresAtDate', 'createdAtDate', 'receivedAtDate', 'tsDate'];
// Old sign-ins are useless after a move, and locks would block deployments.
const SKIP = ['nx_sessions', 'nx_deployment_locks'];

async function requireMongo() {
  const { checkMongoHealth } = await import('../src/lib/mongodb');
  const health = await checkMongoHealth();
  if (!health.ok) throw new Error(`MongoDB cannot be reached: ${health.error}`);
  return health.dbName;
}

async function indexes() {
  const dbName = await requireMongo();
  const { ensureAllIndexes } = await import('../src/lib/mongo/indexes');
  const { created, errors } = await ensureAllIndexes();
  console.log(`${created} indexes are in place in "${dbName}".`);
  if (errors.length) throw new Error(errors.join('\n'));
}

function readLocalData(): Record<string, any[]> {
  const data: Record<string, any[]> = {};
  const main = path.join(process.cwd(), 'data', 'db.json');
  if (fs.existsSync(main)) Object.assign(data, JSON.parse(fs.readFileSync(main, 'utf-8')));
  const extra = path.join(process.cwd(), 'data', 'nx_fallback');
  for (const file of fs.existsSync(extra) ? fs.readdirSync(extra) : []) {
    if (file.endsWith('.json')) data[file.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(extra, file), 'utf-8'));
  }
  return data;
}

async function importLocal() {
  const dbName = await requireMongo();
  await indexes();
  const { getMongoDb } = await import('../src/lib/mongodb');
  const mongo = await getMongoDb();
  const problems: string[] = [];
  for (const [name, rows] of Object.entries(readLocalData())) {
    if (!Array.isArray(rows) || SKIP.includes(name)) continue;
    let added = 0;
    let kept = 0;
    for (const row of rows) {
      if (!row?.id) continue;
      const doc = { ...row };
      delete doc._id;
      for (const f of TTL_FIELDS) if (typeof doc[f] === 'string') doc[f] = new Date(doc[f]);
      try {
        const res = await mongo.collection(name).updateOne({ id: row.id }, { $setOnInsert: doc }, { upsert: true });
        if (res.upsertedCount) added++;
        else kept++;
      } catch (err: any) {
        problems.push(`${name} ${row.id}: ${err.message}`);
      }
    }
    if (added || kept) console.log(`${name}: ${added} added, ${kept} already there`);
  }
  if (problems.length) throw new Error(`${problems.length} records were not imported:\n${problems.join('\n')}`);
  console.log(`Local data is now in "${dbName}".`);
}

async function setPassword(email?: string) {
  if (!email || !email.includes('@')) throw new Error('Usage: npm run admin:set-password -- you@example.com');
  const { db } = await import('../src/lib/db');
  const { hashPassword, revokeUserSessions } = await import('../src/lib/auth');
  const { isPublicDemoPassword } = await import('../src/lib/demo-accounts');
  const { generatePassword } = await import('../src/lib/generate-password');
  const { checkMongoHealth } = await import('../src/lib/mongodb');

  const password = process.env.NEW_PASSWORD || generatePassword(18);
  if (password.length < 8 || isPublicDemoPassword(password)) {
    throw new Error('Choose a password with at least 8 characters that is not a demo password');
  }
  const address = email.trim().toLowerCase();
  const user = await db.getUserByEmail(address);
  if (user) {
    await db.updateUser(user.id, { password: hashPassword(password) });
    await revokeUserSessions(user.id);
  } else {
    await db.createUser({ name: address.split('@')[0], email: address, role: 'admin', company: '', walletBalance: 0, password: hashPassword(password) });
  }
  const where = (await checkMongoHealth()).ok ? 'MongoDB' : 'the local JSON files, because MongoDB cannot be reached';
  console.log(`${user ? 'Password changed' : 'Administrator created'} for ${address} in ${where}.`);
  if (!process.env.NEW_PASSWORD) console.log(`Password: ${password}`);
}

async function main() {
  loadEnvConfig(process.cwd());
  const [command, arg] = process.argv.slice(2);
  if (command === 'indexes') await indexes();
  else if (command === 'import') await importLocal();
  else if (command === 'set-password') await setPassword(arg);
  else throw new Error('Commands: indexes, import, set-password');
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err.message);
    process.exit(1);
  }
);
