import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { PackItem } from "@/lib/packs";

process.env.DATABASE_URL ??= "postgres://mashle:mashle@localhost:5432/mashle";

const { db } = await import("@/lib/db");
const { syncModePack } = await import("@/lib/packs");
const { dealItems } = await import("@/lib/deal");
const { engineFor } = await import("@/lib/modes");

const k = (id: string, clue = id): PackItem => ({ id, clue, answers: { "1": ["apple|apples"], "2": ["plum"] } });
const c = (id: string, clues: string[]): PackItem => ({ id, clues, best: "x", answers: { x: 1000, y: 500 } });
const rowsOf = (mode: string) => db().execute<{ id: string; data: Record<string, unknown>; active: boolean }>(sql`select id, data, active from pack_items where mode = ${mode} order by id`);

beforeAll(async () => {
  await db().execute(sql.raw(readFileSync("db/schema.sql", "utf8")));
  await db().execute(sql`truncate pack_items, used_items`);
});
afterAll(async () => {
  await db().execute(sql`truncate pack_items, used_items`);
  await db().$client.end();
});

describe("question table", () => {
  it("inserts, skips unchanged rows, and retires removed ones", async () => {
    expect(await syncModePack(db(), "krillion", [k("a"), k("b")])).toEqual({ changed: 2, deactivated: 0, total: 2 });
    expect((await syncModePack(db(), "krillion", [k("a"), k("b")])).changed).toBe(0);

    expect(await syncModePack(db(), "krillion", [k("a", "A changed")])).toEqual({ changed: 1, deactivated: 1, total: 1 });
    expect((await rowsOf("krillion")).map((x) => [x.id, x.data.clue, x.active])).toEqual([["a", "A changed", true], ["b", "b", false]]);

    expect((await syncModePack(db(), "krillion", [k("a", "A changed"), k("b")])).changed).toBe(1);
    expect((await rowsOf("krillion")).every((x) => x.active)).toBe(true);
  });

  it("keeps modes apart, even with the same id", async () => {
    await syncModePack(db(), "chainle", [c("a", ["one", "two"])]);
    await syncModePack(db(), "chainle", []);
    expect((await rowsOf("krillion")).filter((x) => x.active)).toHaveLength(2);
  });

  it("groups Chainle puzzles by how many clues they have", async () => {
    await syncModePack(db(), "chainle", [c("p", ["one", "two"]), c("q", ["solo"]), c("t", ["a", "b", "c"])]);
    const pool = await engineFor("chainle")!.pool(db());
    expect(Object.fromEntries(pool.map((i) => [i.id, i.group]))).toEqual({ p: "bridge2", q: "closest", t: "bridge3" });
    expect(await engineFor("chainle")!.prompt("p")).toMatchObject({ clues: ["one", "two"], kind: "bridge2" });
  });

  it("plays retired items a game already picked", async () => {
    await syncModePack(db(), "krillion", [k("a")]);
    const engine = engineFor("krillion")!;
    expect(await db().transaction((tx) => dealItems(tx, "krillion", 3))).toEqual(["a", "a", "a"]);
    const scored = await engine.score("b", [{ playerId: "p1", raw: "apples" }]);
    expect(scored[0].points).toBe(10);
    expect(await engine.prompt("b")).toEqual({ clue: "b" });
  });

  it("explains an empty database", async () => {
    await db().execute(sql`delete from pack_items where mode = 'krillion'`);
    await expect(db().transaction((tx) => dealItems(tx, "krillion", 6))).rejects.toThrow(/db:seed/);
  });
});
