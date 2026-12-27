import { generateDrizzleJson, generateMigration } from "drizzle-kit/api";
import { sql } from "drizzle-orm";
import { readdirSync, readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as schema from "@/lib/schema";

process.env.DATABASE_URL ??= "postgres://mashle:mashle@localhost:5432/mashle";

const { db } = await import("@/lib/db");
const { runMigrations } = await import("@/lib/migrate");

const files = readdirSync("db/migrations").filter((f) => f.endsWith(".sql"));
const applied = async () => (await db().execute<{ n: number }>(sql`select count(*)::int as n from drizzle.__drizzle_migrations`))[0].n;

describe("migrations", () => {
  beforeAll(() => runMigrations(db()));
  afterAll(() => db().$client.end());

  it("cover everything in lib/schema.ts (if not, run npm run db:generate)", async () => {
    const latest = readdirSync("db/migrations/meta").filter((f) => f.endsWith("_snapshot.json")).sort().at(-1);
    const snapshot = JSON.parse(readFileSync(`db/migrations/meta/${latest}`, "utf8"));
    expect(await generateMigration(snapshot, generateDrizzleJson(schema, snapshot.id))).toEqual([]);
  });

  it("run once each", async () => {
    await runMigrations(db());
    expect(await applied()).toBe(files.length);
  });

  it("take over a database that had its tables before there were migrations", async () => {
    await db().execute(sql`drop schema drizzle cascade`);
    // A pre-migration database only has the tables from 0000_start.
    await db().execute(sql`drop table if exists krillion_judge_log, krillion_judge_cache`);
    await runMigrations(db());
    expect(await applied()).toBe(files.length);
  });
});
