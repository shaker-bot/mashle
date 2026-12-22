import { readFileSync } from "node:fs";
import path from "node:path";
import { sql, type SQL } from "drizzle-orm";
import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

declare global {
  // eslint-disable-next-line no-var
  var __mashleSql: postgres.Sql | undefined;
  // eslint-disable-next-line no-var
  var __mashleOrm: Orm | undefined;
  // eslint-disable-next-line no-var
  var __mashleSchema: Promise<void> | undefined;
}

/** One shared connection pool per server instance. `prepare: false` keeps it compatible with poolers like Supabase's. */
export function db(): postgres.Sql {
  if (!globalThis.__mashleSql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set");
    globalThis.__mashleSql = postgres(url, { prepare: false, max: 5, idle_timeout: 20 });
  }
  return globalThis.__mashleSql;
}

export type Orm = PostgresJsDatabase<typeof schema>;
export type Tx = Parameters<Parameters<Orm["transaction"]>[0]>[0];

/** Drizzle needs its own client: it changes how the client reads dates and JSON, which breaks raw queries sharing it. */
export function orm(): Orm {
  if (!globalThis.__mashleOrm) {
    globalThis.__mashleOrm = drizzle(postgres(process.env.DATABASE_URL!, { prepare: false, max: 5, idle_timeout: 20 }), { schema });
  }
  return globalThis.__mashleOrm;
}

export const now = sql`now()`;
export const secondsFromNow = (s: number): SQL => sql`now() + make_interval(secs => ${s})`;
/** Every change players should notice goes with this. */
export const bump = { version: sql`${schema.rooms.version} + 1`, updatedAt: now };

/**
 * Applies db/schema.sql once per server instance, so a fresh database needs no manual setup.
 * Every statement in it is safe to repeat; the transaction lock stops two instances racing.
 */
export function ensureSchema(): Promise<void> {
  if (!globalThis.__mashleSchema) {
    const schema = readFileSync(path.join(process.cwd(), "db", "schema.sql"), "utf8");
    globalThis.__mashleSchema = db()
      .begin(async (tx) => {
        await tx`select pg_advisory_xact_lock(7331001)`;
        await tx.unsafe(schema);
      })
      .then(() => undefined)
      .catch((e) => {
        globalThis.__mashleSchema = undefined;
        throw e;
      });
  }
  return globalThis.__mashleSchema;
}
