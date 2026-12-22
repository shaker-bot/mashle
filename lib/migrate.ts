import { sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import type { Db } from "./db";

// This file is run by the scripts under plain Node, so files it imports for more than types need their extension.

/**
 * Brings the database's tables up to date by running the files in db/migrations that it hasn't had yet. Safe to repeat.
 * It all happens in one transaction, so a failure changes nothing, and the lock stops two builds racing.
 */
export async function runMigrations(db: Db, folder = "db/migrations") {
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(7331001)`);
    await adoptExistingTables(tx as unknown as Db, folder);
    await migrate(tx as unknown as Db, { migrationsFolder: folder });
  });
}

/**
 * Databases from before there were migrations already have every table the first one creates, so it's recorded as done.
 * ydrapoej_games was the last table added back then, so having it means the rest are there too.
 */
async function adoptExistingTables(db: Db, folder: string) {
  const [found] = await db.execute<{ tables: boolean; history: boolean }>(sql`
    select to_regclass('public.ydrapoej_games') is not null as tables,
      to_regclass('drizzle.__drizzle_migrations') is not null as history`);
  if (!found.tables || found.history) return;
  const [first] = readMigrationFiles({ migrationsFolder: folder });
  await db.execute(sql`create schema if not exists drizzle`);
  await db.execute(sql`create table drizzle.__drizzle_migrations (id serial primary key, hash text not null, created_at bigint)`);
  await db.execute(sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${first.hash}, ${first.folderMillis})`);
}
