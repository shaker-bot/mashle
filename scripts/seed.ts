// Brings the tables up to date and copies the clue packs in data/ into the database at DATABASE_URL.
// Usage: DATABASE_URL=... npm run db:seed    (also runs at the start of `npm run build`)
//
// With --if-configured it skips quietly when DATABASE_URL isn't set, and on Vercel it only runs for
// production builds, so a preview build of a branch can't overwrite the live clues.
import { readdirSync, readFileSync } from "node:fs";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { parseKrillionPack } from "../lib/modes/krillion-pack.ts";
import { parseBoards } from "../lib/ydrapoej/pack.ts";
import { runMigrations } from "../lib/migrate.ts";
import { syncModePack, type PackItem } from "../lib/packs.ts";
import type { AnyMode } from "../lib/schema.ts";

const optional = process.argv.includes("--if-configured");
const url = process.env.DATABASE_URL;
if (!url) {
  if (optional) {
    console.log("db:seed skipped: DATABASE_URL is not set.");
    process.exit(0);
  }
  console.error("DATABASE_URL is not set");
  process.exit(1);
}
if (optional && process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
  console.log(`db:seed skipped: ${process.env.VERCEL_ENV} build.`);
  process.exit(0);
}

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const json = (p: string) => JSON.parse(read(p)) as PackItem[];

/** Where each mode's content comes from. */
const PACKS: Record<AnyMode, () => PackItem[]> = {
  krillion: () => parseKrillionPack(read("data/krillion.txt")).map((c) => ({ ...c })),
  chainle: () => json("data/chainle.json"),
  hotcold: () => json("data/packs/hotcold.json"),
  herd: () => json("data/packs/herd.json"),
  ladder: () => json("data/packs/ladder.json"),
  fakedef: () => json("data/packs/fakedef.json"),
  ydrapoej: () =>
    readdirSync(new URL("../data/ydrapoej/", import.meta.url))
      .filter((f) => f.endsWith(".txt"))
      .sort()
      .flatMap((f) => parseBoards(read(`data/ydrapoej/${f}`)).map((b) => ({ ...b }))),
};

const db = drizzle(postgres(url, { prepare: false, max: 1, onnotice: () => {} }));
try {
  await runMigrations(db);
  for (const [mode, load] of Object.entries(PACKS) as [AnyMode, () => PackItem[]][]) {
    const c = await syncModePack(db, mode, load());
    console.log(`${mode}: ${c.total} in pack, ${c.changed} added or updated, ${c.deactivated} retired`);
  }
} finally {
  await db.$client.end();
}
