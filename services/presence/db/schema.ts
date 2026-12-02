import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';
export const presence = sqliteTable('presence', {
  id: text('id').primaryKey(),
  seen: integer('seen').notNull(),
}, table => [index('presence_seen_idx').on(table.seen)]);
