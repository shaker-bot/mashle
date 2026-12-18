// Creates the tables and copies the clue packs in data/ into the database at DATABASE_URL.
// Usage: DATABASE_URL=... npm run db:seed    (also runs at the start of `npm run build`)
//
// With --if-configured it skips quietly when DATABASE_URL isn't set, and on Vercel it only runs for
// production builds, so a preview build of a branch can't overwrite the live clues.
import { existsSync, readFileSync } from "node:fs";
import postgres from "postgres";
import { parseKrillionPack } from "../lib/modes/krillion-pack.ts";
import { syncModePack, syncPacks, type PackItem } from "../lib/packs.ts";
import type { ChainlePuzzle } from "../lib/modes/chainle.ts";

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
const krillion = parseKrillionPack(read("data/krillion.txt"));
const chainle = JSON.parse(read("data/chainle.json")) as ChainlePuzzle[];

const PACK_MODES = ["hotcold", "herd", "ladder", "fakedef"];

const sql = postgres(url, { prepare: false, max: 1, onnotice: () => {} });
try {
  await sql.unsafe(read("db/schema.sql"));
  const r = await syncPacks(sql, krillion, chainle);
  for (const [mode, c] of Object.entries(r))
    console.log(`${mode}: ${c.total} in pack, ${c.changed} added or updated, ${c.deactivated} retired`);
  // Newer modes: data/packs/<mode>.json, an array of { id, ... } objects.
  for (const mode of PACK_MODES) {
    const file = `data/packs/${mode}.json`;
    if (!existsSync(new URL(`../${file}`, import.meta.url))) continue;
    const c = await syncModePack(sql, mode, JSON.parse(read(file)) as PackItem[]);
    console.log(`${mode}: ${c.total} in pack, ${c.changed} added or updated, ${c.deactivated} retired`);
  }
} finally {
  await sql.end();
}
