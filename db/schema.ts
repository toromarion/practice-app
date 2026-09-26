// Intentionally empty by default.
// Add Drizzle tables here when the site actually needs a database.
// See examples/d1/db/schema.ts for an opt-in example.
import {sqliteTable,text,integer,index} from 'drizzle-orm/sqlite-core';
export const menus=sqliteTable('menus',{id:text('id').primaryKey(),owner:text('owner').notNull(),mode:text('mode').notNull(),title:text('title').notNull(),content:text('content').notNull(),place:text('place').notNull(),kind:text('kind').notNull(),count:integer('count').notNull(),createdAt:text('created_at').notNull()},t=>[index('idx_menus_owner').on(t.owner)]);
export const records=sqliteTable('records',{id:text('id').primaryKey(),owner:text('owner').notNull(),menuId:text('menu_id').notNull().references(()=>menus.id),date:text('date').notNull(),count:integer('count').notNull(),mode:text('mode').notNull(),title:text('title').notNull(),content:text('content').notNull(),place:text('place').notNull(),kind:text('kind').notNull()},t=>[index('idx_records_owner_date').on(t.owner,t.date),index('idx_records_menu_date').on(t.menuId,t.date)]);
