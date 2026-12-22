// Brings the tables at DATABASE_URL up to date (see db/migrations). Usage: DATABASE_URL=... npm run db:migrate
// `npm run db:seed` does this first too, so a production build needs no separate step.
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { runMigrations } from "../lib/migrate.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
const db = drizzle(postgres(url, { prepare: false, max: 1, onnotice: () => {} }));
try {
  await runMigrations(db);
  console.log("The tables are up to date.");
} finally {
  await db.$client.end();
}
