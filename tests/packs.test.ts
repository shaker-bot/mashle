import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { PackItem } from "@/lib/packs";

process.env.DATABASE_URL ??= "postgres://mashle:mashle@localhost:5432/mashle";

const { db, orm } = await import("@/lib/db");
const { dropOldTables, syncModePack } = await import("@/lib/packs");
const { dealItems } = await import("@/lib/deal");
const { engineFor } = await import("@/lib/modes");

const k = (id: string, clue = id): PackItem => ({ id, clue, answers: { "1": ["apple|apples"], "2": ["plum"] } });
const c = (id: string, clues: string[]): PackItem => ({ id, clues, best: "x", answers: { x: 1000, y: 500 } });
const rowsOf = (mode: string) => db()`select id, data, active from pack_items where mode = ${mode} order by id`;

beforeAll(async () => {
  await db().unsafe(readFileSync("db/schema.sql", "utf8"));
  await db()`truncate pack_items, used_items`;
});
afterAll(async () => {
  await db()`drop table if exists krillion_clues, chainle_puzzles`;
  await db()`truncate pack_items, used_items`;
  await db().end();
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
    const pool = await engineFor("chainle")!.pool(orm());
    expect(Object.fromEntries(pool.map((i) => [i.id, i.group]))).toEqual({ p: "bridge2", q: "closest", t: "bridge3" });
    expect(await engineFor("chainle")!.prompt("p")).toMatchObject({ clues: ["one", "two"], kind: "bridge2" });
  });

  it("plays retired items a game already picked", async () => {
    await syncModePack(db(), "krillion", [k("a")]);
    const engine = engineFor("krillion")!;
    expect(await orm().transaction((tx) => dealItems(tx, "krillion", 3))).toEqual(["a", "a", "a"]);
    const scored = await engine.score("b", [{ playerId: "p1", raw: "apples" }]);
    expect(scored[0].points).toBe(10);
    expect(await engine.prompt("b")).toEqual({ clue: "b" });
  });

  it("explains an empty database", async () => {
    await db()`delete from pack_items where mode = 'krillion'`;
    await expect(orm().transaction((tx) => dealItems(tx, "krillion", 6))).rejects.toThrow(/db:seed/);
  });
});

describe("the old Krillion and Chainle tables", () => {
  it("does nothing when they don't exist", async () => {
    await db()`drop table if exists krillion_clues, chainle_puzzles`;
    expect(await dropOldTables(db())).toEqual([]);
  });

  it("are dropped once questions only they had are copied over as retired", async () => {
    await db()`create table krillion_clues (id text primary key, clue text not null, answers jsonb not null, active boolean not null default true)`;
    await db()`create table chainle_puzzles (id text primary key, clues text[] not null, best text not null, answers jsonb not null, active boolean not null default true)`;
    await db()`insert into krillion_clues (id, clue, answers) values ('a', 'Old wording', '{}'), ('gone-k', 'Gone', '{"1": ["fig"]}')`;
    await db()`insert into chainle_puzzles (id, clues, best, answers) values ('gone-c', '{red,blue}', 'x', '{"x": 1000}')`;
    await syncModePack(db(), "krillion", [k("a")]);

    expect(await dropOldTables(db())).toEqual(["krillion_clues", "chainle_puzzles"]);
    expect(await dropOldTables(db())).toEqual([]);
    expect((await db()`select to_regclass('krillion_clues') as k, to_regclass('chainle_puzzles') as c`)[0]).toEqual({ k: null, c: null });
    expect((await rowsOf("krillion")).map((x) => [x.id, x.data.clue, x.active])).toEqual([["a", "a", true], ["gone-k", "Gone", false]]);
    expect((await engineFor("krillion")!.score("gone-k", [{ playerId: "p", raw: "fig" }]))[0].points).toBe(10);
    expect((await engineFor("chainle")!.score("gone-c", [{ playerId: "p", raw: "x" }]))[0].points).toBe(1000);
  });

  it("stay as they were when dropping fails", async () => {
    await db()`create table krillion_clues (id text primary key, clue text not null, answers jsonb not null)`;
    await db()`insert into krillion_clues values ('late', 'Late', '{}')`;
    await db()`create table chainle_puzzles (id text primary key)`; // missing columns, so the second step fails
    await expect(dropOldTables(db())).rejects.toThrow(/clues/);
    expect((await db()`select count(*)::int as n from krillion_clues`)[0].n).toBe(1);
    expect((await rowsOf("krillion")).map((x) => x.id)).not.toContain("late");
  });
});
