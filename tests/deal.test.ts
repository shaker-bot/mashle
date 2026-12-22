import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { Mode } from "@/lib/game";
import type { PackItem } from "@/lib/packs";

process.env.DATABASE_URL ??= "postgres://mashle:mashle@localhost:5432/mashle";
process.env.SESSION_SECRET ??= "test-secret-test-secret-test-secret";

const { db } = await import("@/lib/db");
const { dealItems, questionCounts, resetUsed } = await import("@/lib/deal");
const { engineFor } = await import("@/lib/modes");
const { syncModePack } = await import("@/lib/packs");
const rooms = await import("@/lib/rooms");
const { readToken } = await import("@/lib/auth");

const deal = (mode: Mode, n: number) => db().transaction((tx) => dealItems(tx, mode, n));
const word = (id: string): PackItem => ({ id, word: id, pos: "noun", definition: "x" });
const words = (n: number) => Array.from({ length: n }, (_, i) => word(`w${i}`));

/** 40 two-word, 6 three-word and 3 single-word puzzles, so the groups run out at different times. */
const chainle = [...Array(49)].map((_, i) => ({
  id: `c${i}`,
  clues: i < 40 ? ["a", "b"] : i < 46 ? ["a", "b", "c"] : ["a"],
  best: "x",
  answers: { x: 1000 },
}));
const krillion = [...Array(30)].map((_, i) => ({ id: `k${i}`, clue: `k${i}`, answers: { "1": ["x"] } }));
const packs: Record<string, PackItem[]> = {
  krillion,
  chainle,
  hotcold: [...Array(37)].map((_, i) => ({ id: `h${i}`, category: i < 25 ? "An animal" : i < 28 ? "A thing" : "An action (verb)" })),
  herd: [...Array(25)].map((_, i) => ({ id: `r${i}`, prompt: "x" })),
  ladder: [...Array(33)].map((_, i) => ({ id: `l${i}`, level: i < 3 ? 1 : i < 28 ? 2 : 3 })),
  fakedef: words(20),
};

beforeAll(async () => {
  await db().execute(sql.raw(readFileSync("db/schema.sql", "utf8")));
});
beforeEach(async () => {
  await db().execute(sql`truncate used_items, pack_items`);
  for (const [mode, items] of Object.entries(packs) as [Mode, PackItem[]][]) await syncModePack(db(), mode, items);
});
afterAll(async () => {
  await db().execute(sql`truncate used_items, pack_items`);
  await db().$client.end();
});

describe("dealing questions", () => {
  it.each(["krillion", "chainle", "hotcold", "herd", "ladder", "fakedef"] as Mode[])("%s uses every question before any repeats", async (mode) => {
    const all = (await engineFor(mode)!.pool(db())).map((i) => i.id);
    const seen: string[] = [];
    while (seen.length < all.length) {
      const game = await deal(mode, 6);
      expect(new Set(game).size).toBe(6);
      const fresh = Math.min(6, all.length - seen.length);
      // The game that crosses the end still includes every question that was left.
      expect(game.filter((id) => !seen.includes(id))).toHaveLength(fresh);
      seen.push(...game.filter((id) => !seen.includes(id)));
    }
    expect([...seen].sort()).toEqual([...all].sort());
  });

  it("starts over after the last question, counting the crossing game as used", async () => {
    for (let i = 0; i < 4; i++) await deal("fakedef", 6); // 20 words: the fourth game has 2 left and borrows 4
    expect((await questionCounts(db())).fakedef).toEqual({ total: 20, unused: 14 });
  });

  it("keeps the usual round mix and order while it can", async () => {
    const game = await deal("chainle", 6);
    const group = new Map((await engineFor("chainle")!.pool(db())).map((i) => [i.id, i.group]));
    expect(game.map((id) => group.get(id))).toEqual(["bridge2", "bridge2", "bridge2", "bridge2", "bridge3", "closest"]);
  });

  it("never deals one question to two games starting together", async () => {
    await syncModePack(db(), "fakedef", words(120));
    const games = await Promise.all(Array.from({ length: 12 }, () => deal("fakedef", 10)));
    expect(new Set(games.flat()).size).toBe(120);
  });

  it("remembers used questions through a re-seed, and counts new ones as unused", async () => {
    const first = await deal("fakedef", 10);
    await syncModePack(db(), "fakedef", [...words(20).map((w) => ({ ...w, definition: "edited" })), word("new1"), word("new2")]);
    expect((await questionCounts(db())).fakedef).toEqual({ total: 22, unused: 12 });
    const next = [...(await deal("fakedef", 6)), ...(await deal("fakedef", 6))];
    expect(next.filter((id) => first.includes(id))).toEqual([]);
    expect(next).toEqual(expect.arrayContaining(["new1", "new2"]));
  });

  it("resets one mode without touching the others", async () => {
    await deal("fakedef", 6);
    await deal("herd", 6);
    await db().transaction((tx) => resetUsed(tx, "fakedef"));
    const c = await questionCounts(db());
    expect([c.fakedef.unused, c.herd.unused]).toEqual([20, 19]);
  });

  it("doesn't use anything up when starting a game fails", async () => {
    await expect(db().transaction(async (tx) => { await dealItems(tx, "herd", 6); throw new Error("nope"); })).rejects.toThrow("nope");
    expect((await questionCounts(db())).herd.unused).toBe(25);
  });
});

describe("in a room", () => {
  it("marks questions when the game starts, across rooms, and only lets a host reset them in the lobby", async () => {
    const make = () => rooms.createRoom({ name: "Host", password: "hunter22", mode: "krillion", rounds: 10 });
    const [a, b] = [await make(), await make()];
    const guest = await rooms.joinRoom(b.code, { name: "Ana", password: "hunter22" });
    await rooms.startGame(readToken(a.token), a.code);
    expect(await rooms.questionsLeft(readToken(b.token), b.code)).toEqual({ total: 30, unused: 20 });
    await expect(rooms.resetQuestions(readToken(guest.token), b.code)).rejects.toThrow(/Only the host/);
    await expect(rooms.resetQuestions(readToken(a.token), a.code)).rejects.toThrow(/lobby/);
    await rooms.resetQuestions(readToken(b.token), b.code);
    expect((await rooms.questionsLeft(readToken(b.token), b.code)).unused).toBe(30);
    await expect(rooms.questionsLeft(null, b.code)).rejects.toThrow(/Join this room/);
  });

  it("starts many rooms at once without running out of connections", async () => {
    const made = await Promise.all(Array.from({ length: 8 }, () => rooms.createRoom({ name: "Host", password: "hunter22", mode: "herd", rounds: 6 })));
    await Promise.all(made.map((r) => rooms.startGame(readToken(r.token), r.code)));
    const rows = await db().execute<{ plan: string[] }>(sql`select plan from rooms where code = any(${sql.param(made.map((r) => r.code))})`);
    expect(rows.every((r) => new Set(r.plan).size === 6)).toBe(true);
  });
});
