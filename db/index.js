import { getDatabase } from '@netlify/database';
import { and, eq, notInArray, or } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/netlify-db';
import { isDeepStrictEqual } from 'node:util';
import { getSeedData } from '../store.js';
import { records } from './schema.ts';

const collections = ['wards', 'tankers', 'tankerRequests', 'leakages', 'notifications'];
const dataset = and(eq(records.collection, 'system'), eq(records.id, 'dataset'));
let database;

function getDb() {
  if (!database) {
    const client = getDatabase();
    if (client.driver === 'server') client.pool.options.idleTimeoutMillis = 30_000;
    database = drizzle({ client });
  }
  return database;
}

function collectionRows(data) {
  return collections.flatMap((collection) => data[collection].map((payload) => ({
    collection, id: payload.id, ownerId: payload.ownerId ?? null, payload,
  })));
}

function unpack(rows) {
  const data = Object.fromEntries(collections.map((collection) => [collection, []]));
  for (const { collection, payload } of rows) {
    if (collection === 'system') Object.assign(data, payload);
    else data[collection].push(payload);
  }
  data.wards.sort((left, right) => left.code.localeCompare(right.code));
  data.tankers.sort((left, right) => left.id.localeCompare(right.id));
  for (const collection of ['tankerRequests', 'leakages', 'notifications']) {
    data[collection].sort((left, right) => right.createdAt.localeCompare(left.createdAt));
  }
  return data;
}

async function seed(transaction) {
  const data = getSeedData();
  const inserted = await transaction.insert(records).values({
    collection: 'system',
    id: 'dataset',
    payload: { meta: data.meta, analyticsHistory: data.analyticsHistory },
  }).onConflictDoNothing().returning({ id: records.id });
  if (inserted.length) await transaction.insert(records).values(collectionRows(data));
}

async function selectRecords(client, user) {
  if (user?.admin) return client.select().from(records);
  const publicRecords = notInArray(records.collection, ['tankers', 'tankerRequests', 'leakages']);
  return client.select().from(records).where(user?.id ? or(publicRecords, eq(records.ownerId, user.id)) : publicRecords);
}

export async function loadDb(user) {
  const db = getDb();
  let rows = await selectRecords(db, user);
  if (!rows.some((row) => row.collection === 'system')) {
    await db.transaction(seed);
    rows = await selectRecords(db, user);
  }
  return unpack(rows);
}

export async function updateDb(update) {
  return getDb().transaction(async (transaction) => {
    await seed(transaction);
    await transaction.select({ id: records.id }).from(records).where(dataset).for('update');
    const rows = await transaction.select().from(records);
    const data = unpack(rows);
    const before = new Map(collectionRows(structuredClone(data)).map((row) => [`${row.collection}:${row.id}`, row]));
    const result = await update(data);
    for (const row of collectionRows(data)) {
      if (isDeepStrictEqual(before.get(`${row.collection}:${row.id}`), row)) continue;
      await transaction.insert(records).values(row).onConflictDoUpdate({
        target: [records.collection, records.id],
        set: { payload: row.payload, ownerId: row.ownerId },
      });
    }
    return result;
  });
}
