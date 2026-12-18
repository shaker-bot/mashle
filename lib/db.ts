import { readFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";

declare global {
  // eslint-disable-next-line no-var
  var __mashleSql: postgres.Sql | undefined;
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
