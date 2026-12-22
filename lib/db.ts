import { sql, type SQL } from "drizzle-orm";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { rooms } from "./schema";

declare global {
  // eslint-disable-next-line no-var
  var __mashleDb: Db | undefined;
}

export type Db = PostgresJsDatabase & { $client: postgres.Sql };
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

/**
 * The database, through Drizzle; the tables are described in lib/schema.ts. One shared connection pool per server
 * instance. `prepare: false` keeps it compatible with poolers like Supabase's.
 */
export function db(): Db {
  if (!globalThis.__mashleDb) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    globalThis.__mashleDb = drizzle(postgres(url, { prepare: false, max: 5, idle_timeout: 20 }));
  }
  return globalThis.__mashleDb;
}

/** The database's clock, which every deadline runs on. */
export const now = sql`now()`;
export const secondsFromNow = (s: number): SQL => sql`now() + make_interval(secs => ${s})`;
/** Every change players should notice goes with this. */
export const bump = { version: sql`${rooms.version} + 1`, updatedAt: now };
