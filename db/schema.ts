import { index, jsonb, pgTable, primaryKey, text } from 'drizzle-orm/pg-core';

export const records = pgTable('municipal_records', {
  collection: text('collection').notNull(),
  id: text('id').notNull(),
  ownerId: text('owner_id'),
  payload: jsonb('payload').notNull(),
}, (table) => [
  primaryKey({ columns: [table.collection, table.id] }),
  index('municipal_records_owner_idx').on(table.ownerId),
]);
