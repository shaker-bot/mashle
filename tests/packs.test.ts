import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { ChainlePuzzle } from "@/lib/modes/chainle";
import type { KrillionClue } from "@/lib/modes/krillion";

process.env.DATABASE_URL ??= "postgres://mashle:mashle@localhost:5432/mashle";

const { db } = await import("@/lib/db");
const { syncPacks } = await import("@/lib/packs");
const { dealItems } = await import("@/lib/deal");
const { engineFor } = await import("@/lib/modes");

const k = (id: string, clue = id): KrillionClue => ({ id, clue, answers: { "1": ["apple|apples"], "2": ["plum"] } });
const c = (id: string, clues: string[]): ChainlePuzzle => ({ id, clues, best: "x", answers: { x: 1000, y: 500 } });

beforeAll(async () => {
  await db().unsafe(readFileSync("db/schema.sql", "utf8"));
  await db()`truncate krillion_clues, chainle_puzzles`;
});
afterAll(async () => {
  await db().end();
});

describe("clue tables", () => {
  it("inserts, skips unchanged rows, and retires removed ones", async () => {
    let r = await syncPacks(db(), [k("a"), k("b")], [c("p", ["one", "two"]), c("q", ["solo"])]);
    expect(r.krillion).toEqual({ changed: 2, deactivated: 0, total: 2 });
    expect(r.chainle).toEqual({ changed: 2, deactivated: 0, total: 2 });

    r = await syncPacks(db(), [k("a"), k("b")], [c("p", ["one", "two"]), c("q", ["solo"])]);
    expect([r.krillion.changed, r.chainle.changed]).toEqual([0, 0]);

    r = await syncPacks(db(), [k("a", "A changed")], [c("p", ["one", "two"]), c("q", ["solo"])]);
    expect(r.krillion).toEqual({ changed: 1, deactivated: 1, total: 1 });
    const rows = await db()`select id, clue, active from krillion_clues order by id`;
    expect(rows.map((x) => [x.id, x.clue, x.active])).toEqual([["a", "A changed", true], ["b", "b", false]]);

    r = await syncPacks(db(), [k("a", "A changed"), k("b")], [c("p", ["one", "two"]), c("q", ["solo"])]);
    expect(r.krillion.changed).toBe(1);
    expect((await db()`select count(*)::int as n from krillion_clues where active`)[0].n).toBe(2);
  });

  it("stores the Chainle round kind and answers as given", async () => {
    await syncPacks(db(), [k("a")], [c("p", ["one", "two"]), c("q", ["solo"]), c("t", ["a", "b", "c"])]);
    const rows = await db()`select id, kind, clues, answers from chainle_puzzles order by id`;
    expect(rows.map((x) => [x.id, x.kind])).toEqual([["p", "bridge2"], ["q", "closest"], ["t", "bridge3"]]);
    expect(rows[0].clues).toEqual(["one", "two"]);
    expect(rows[0].answers).toEqual({ x: 1000, y: 500 });
  });

  it("plays from the tables, including retired items a game already picked", async () => {
    const engine = engineFor("krillion")!;
    expect(await db().begin((tx) => dealItems(tx, "krillion", 3))).toEqual(["a", "a", "a"]);
    const scored = await engine.score("b", [{ playerId: "p1", raw: "apples" }]);
    expect(scored[0].points).toBe(10);
    expect(await engine.prompt("b")).toEqual({ clue: "b" });
  });

  it("explains an empty database", async () => {
    await db()`truncate krillion_clues`;
    await expect(db().begin((tx) => dealItems(tx, "krillion", 6))).rejects.toThrow(/db:seed/);
  });
});
