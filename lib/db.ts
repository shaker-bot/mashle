import postgres from "postgres";

declare global {
  // eslint-disable-next-line no-var
  var __mashleSql: postgres.Sql | undefined;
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
