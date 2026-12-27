import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync, statSync } from "node:fs";
import type { HotColdItem } from "@/lib/modes/hotcold-core";

process.env.DATABASE_URL ??= "postgres://mashle:mashle@localhost:5432/mashle_hotcold";
process.env.SESSION_SECRET ??= "test-secret-test-secret-test-secret";

const core = await import("@/lib/modes/hotcold-core");
const { planRounds } = await import("@/lib/modes/hotcold");
const { db } = await import("@/lib/db");
const { runMigrations } = await import("@/lib/migrate");
const rooms = await import("@/lib/rooms");
const { readToken } = await import("@/lib/auth");
const {
  judgeGuess, prepareTarget, prepareVocab, rankPoints, hitPoints, scoreGuesses, cleanGuess,
  MAX_GUESSES, HINT_COST, HINT_MOVE, hintUnlocked, applyHintCost,
} = core;
const { meta } = await import("@/lib/modes/hotcold.meta");

const PACK_FILE = "data/packs/hotcold.json";
const pack = JSON.parse(readFileSync(PACK_FILE, "utf8")) as ({ id: string } & Partial<HotColdItem> & { words?: string })[];
const packById = new Map(pack.map((p) => [p.id, p]));

// A tiny made-up target for the pure-function tests.
const tiny = prepareTarget({
  target: "paint",
  category: "A thing",
  near: "brush colour canvas wall art",
  top: [["brush", 1], ["colour", 2], ["canvas", 3], ["wall", 4], ["art", 5]],
  hits: ["paints", "painted"],
  forms: ["painter"],
});
const tinyVocab = prepareVocab("the brush colour canvas wall art piano puppy elephant paint paints painted painter");

describe("hot & cold rules", () => {
  it("scores the closest guess on a smooth curve", () => {
    expect(rankPoints(1)).toBe(700);
    expect(rankPoints(10)).toBe(500);
    expect(rankPoints(100)).toBe(250);
    expect(rankPoints(1000)).toBe(50);
    expect(rankPoints(null)).toBe(0);
    for (let r = 1; r < 1000; r++) expect(rankPoints(r + 1)).toBeLessThanOrEqual(rankPoints(r));
  });

  it("gives a hit 1,000 plus speed and spare-guess bonuses", () => {
    expect(MAX_GUESSES).toBe(12);
    expect(meta.stages[0]).toBe(90);
    expect(hitPoints(0, 1)).toBe(1000 + 200 + 110);
    expect(hitPoints(90_000, 12)).toBe(1000);
    expect(hitPoints(45_000, 5)).toBe(1000 + 100 + 70);
    expect(hitPoints(999_999, 3)).toBe(1090);
  });

  it("unlocks the extra clue after four guesses, or sooner when the best guess is still cold or past rank 200", () => {
    expect(hintUnlocked([])).toBe(false);
    expect(hintUnlocked([{ rank: 40 }])).toBe(false);
    expect(hintUnlocked([{ rank: 200 }])).toBe(false);
    expect(hintUnlocked([{ rank: 201 }])).toBe(true);
    expect(hintUnlocked([{ rank: null }])).toBe(true);
    expect(hintUnlocked([{ rank: 12 }, { rank: 80 }, { rank: 90 }, { rank: 70 }])).toBe(true);
  });

  it("takes 150 points for the extra clue and never drops a score below 0", () => {
    expect(HINT_COST).toBe(150);
    expect(applyHintCost(700, false)).toBe(700);
    expect(applyHintCost(700, true)).toBe(550);
    expect(applyHintCost(50, true)).toBe(0);
    expect(applyHintCost(0, true)).toBe(0);
  });

  it("cleans guesses and refuses anything that isn't one word", () => {
    expect(cleanGuess("  Café ")).toBe("cafe");
    expect(() => cleanGuess("ice cream")).toThrow(/one word/);
    expect(() => cleanGuess("r2d2")).toThrow(/Letters only/);
  });

  it("judges hits, ranks, cold words, and refuses non-words, repeats and forms without using a guess", () => {
    expect(judgeGuess(tiny, tinyVocab, "Canvas", [])).toEqual({ word: "canvas", rank: 3, hit: false, left: 11 });
    expect(judgeGuess(tiny, tinyVocab, "piano", ["canvas"])).toEqual({ word: "piano", rank: null, hit: false, left: 10 });
    expect(judgeGuess(tiny, tinyVocab, "paint", []).hit).toBe(true);
    expect(judgeGuess(tiny, tinyVocab, "PAINTS", []).hit).toBe(true);
    expect(judgeGuess(tiny, tinyVocab, "painted", []).hit).toBe(true);
    // A plural the list doesn't have counts as its singular.
    expect(judgeGuess(tiny, tinyVocab, "brushes", []).word).toBe("brush");
    expect(() => judgeGuess(tiny, tinyVocab, "canvas", ["canvas"])).toThrow(/already tried/);
    expect(() => judgeGuess(tiny, tinyVocab, "painter", [])).toThrow(/built on the secret word/);
    expect(() => judgeGuess(tiny, tinyVocab, "elephnat", [])).toThrow(/Did you mean \u201celephant\u201d/);
    expect(() => judgeGuess(tiny, tinyVocab, "xqzzv", [])).toThrow(/isn't in our word list/);
  });

  it("scores a round from the stored guesses", () => {
    const mv = (word: string, ms = 10_000) => ({ raw: word, result: { word }, ms });
    expect(scoreGuesses(tiny, [])).toMatchObject({ points: 0, best: null, guesses: 0 });
    expect(scoreGuesses(tiny, [mv("piano")])).toMatchObject({ points: 0, best: "piano", rank: null });
    expect(scoreGuesses(tiny, [mv("art"), mv("colour"), mv("piano")])).toMatchObject({ points: rankPoints(2), best: "colour", rank: 2 });
    const hit = scoreGuesses(tiny, [mv("art"), mv("paints", 15_000)]);
    expect(hit).toMatchObject({ hit: true, best: "paint", guesses: 2, points: hitPoints(15_000, 2) });
  });

  it("plans rounds with a spread of categories and a friendly first round", () => {
    const items = pack.filter((p) => !p.id.startsWith("_")).map((p) => ({ id: p.id, category: p.category! }));
    for (let i = 0; i < 30; i++) {
      for (const n of [6, 10]) {
        const plan = planRounds(items, n);
        expect(new Set(plan).size).toBe(n);
        const cats = plan.map((id) => packById.get(id)!.category!);
        expect(cats.filter((c) => /^(An action|A describing)/.test(c))).toHaveLength(Math.round(n / 5));
        expect(cats[0]).not.toMatch(/^(An action|A describing)/);
        expect(new Set(cats).size).toBeGreaterThanOrEqual(n - 2);
      }
    }
  });
});

describe("hot & cold pack", () => {
  it("has 300+ targets, each with 1,000 ranked words, and stays a reasonable size", () => {
    expect(statSync(PACK_FILE).size).toBeLessThan(15_000_000);
    const vocab = new Set(packById.get("_vocab")!.words!.split(" "));
    expect(vocab.size).toBeGreaterThan(30_000);
    for (const w of ["fuck", "porn", "nazi"]) expect(vocab.has(w)).toBe(false);
    const targets = pack.filter((p) => !p.id.startsWith("_"));
    expect(targets.length).toBeGreaterThanOrEqual(300);
    for (const t of targets) {
      const near = t.near!.split(" ");
      expect(near).toHaveLength(1000);
      expect(new Set(near).size).toBe(1000);
      expect(near).not.toContain(t.target);
      for (const h of [...t.hits!, ...t.forms!]) expect(near).not.toContain(h);
      expect(t.top).toHaveLength(10);
      for (const [w, rank] of t.top!) expect(near[rank - 1]).toBe(w);
      expect(vocab.has(t.target!)).toBe(true);
      expect(t.category).toBeTruthy();
      expect(t.letters).toBe(t.target!.length);
      if (t.starter) {
        const rank = near.indexOf(t.starter) + 1;
        expect(rank).toBeGreaterThanOrEqual(80);
        expect(rank).toBeLessThanOrEqual(180);
        expect(t.starter.length).toBeGreaterThanOrEqual(4);
        expect(t.starter).not.toBe(t.target);
        expect(t.starter.includes(t.target!)).toBe(false);
        expect(t.hits).not.toContain(t.starter);
        expect(t.forms).not.toContain(t.starter);
      }
      if (t.hint) {
        const rank = near.indexOf(t.hint) + 1;
        expect(rank).toBeGreaterThanOrEqual(25);
        expect(rank).toBeLessThanOrEqual(50);
        expect(t.hint.length).toBeGreaterThanOrEqual(4);
        expect(t.hint).not.toBe(t.target);
        expect(t.hint.includes(t.target!)).toBe(false);
        expect(t.hint).not.toBe(t.starter);
        expect(t.hits).not.toContain(t.hint);
        expect(t.forms).not.toContain(t.hint);
      }
    }
    expect(targets.filter((t) => t.starter).length).toBeGreaterThan(targets.length * 0.8);
    expect(packById.has("apple")).toBe(false);
    expect(packById.has("pyramid")).toBe(false);
    expect(packById.has("cross")).toBe(false);
    expect(packById.get("lamb")!.category).toBe("Food or drink");
  });
});

describe("hot & cold game", () => {
  beforeAll(async () => {
    await runMigrations(db());
    const { syncModePack } = await import("@/lib/packs");
    await syncModePack(db(), "hotcold", pack);
  });
  afterAll(async () => {
    await db().$client.end();
  });

  it("plays a round of private guesses, ends when everyone is done, and reveals", async () => {
    const r = await rooms.createRoom({ name: "Host", password: "hunter22", mode: "hotcold", rounds: 6 });
    const host = readToken(r.token);
    const j = await rooms.joinRoom(r.code, { name: "Ana", password: "hunter22" });
    const guest = readToken(j.token);
    await rooms.startGame(host, r.code);
    const [{ plan }] = await db().execute<{ plan: string[] }>(sql`select plan from rooms where code = ${r.code}`);
    expect(plan).toHaveLength(6);
    plan[0] = "pancake";
    plan[1] = "lion";
    await db().execute(sql`update rooms set plan = ${JSON.stringify(plan)}::jsonb where code = ${r.code}`);

    let s = await rooms.getRoomState(guest, r.code);
    const pancake = packById.get("pancake")!;
    expect(s.round?.stageSeconds).toBe(90);
    expect(s.round?.prompt).toEqual({
      category: "Food or drink",
      letters: 7,
      starter: pancake.starter ?? null,
      guesses: MAX_GUESSES,
    });
    expect(JSON.stringify(s.round)).not.toContain("pancake");
    if (pancake.hint) expect(JSON.stringify(s.round?.prompt)).not.toContain(pancake.hint);

    const guess = (who: typeof host, word: string) => rooms.move(who, r.code, { round: 1, stage: 0, input: word });
    expect(await guess(host, "waffle")).toEqual({ word: "waffle", rank: 1, hit: false, left: 11 });
    await expect(guess(host, "waffle")).rejects.toThrow(/already tried/);
    await expect(guess(host, "wafflz")).rejects.toThrow(/word list/);
    const piano = (await guess(host, "piano")) as { rank: number | null; left: number };
    expect(piano).toMatchObject({ rank: null, left: 10 });
    expect(await guess(host, "Pancakes")).toMatchObject({ hit: true, rank: 0, left: 9 });
    await expect(guess(host, "syrup")).rejects.toThrow(/already locked in/);

    // Host's history survives a refresh; the guest can't see it.
    s = await rooms.getRoomState(host, r.code);
    expect(s.round?.yourAnswer).toBe("pancake");
    expect((s.round?.mine.guesses as { word: string }[]).map((g) => g.word)).toEqual(["waffle", "piano", "pancakes"]);
    s = await rooms.getRoomState(guest, r.code);
    expect(s.round?.mine).toMatchObject({ guesses: [], left: 12, done: false, hint: null });
    expect(s.round?.answeredIds).toEqual([s.players[0].id]);

    // Extra clue stays locked until the player is stuck. A cold first guess unlocks it.
    await expect(rooms.move(guest, r.code, { round: 1, stage: 0, input: HINT_MOVE })).rejects.toThrow(/extra clue/i);
    await guess(guest, "piano");
    s = await rooms.getRoomState(guest, r.code);
    expect(s.round?.mine).toMatchObject({ hintReady: true, hint: null, left: 11 });
    const hinted = await rooms.move(guest, r.code, { round: 1, stage: 0, input: HINT_MOVE }) as { hint: string; left: number };
    expect(hinted.hint).toBe(pancake.hint);
    expect(hinted.left).toBe(11);
    await expect(rooms.move(guest, r.code, { round: 1, stage: 0, input: HINT_MOVE })).rejects.toThrow(/already/);
    s = await rooms.getRoomState(guest, r.code);
    expect(s.round?.mine).toMatchObject({ hint: pancake.hint, left: 11 });
    expect(JSON.stringify(s.round)).not.toContain("pancake");

    // The guest uses the rest of the twelve guesses without finding it, which locks in their closest and ends the round.
    const words = ["car", "bread", "syrup", "cake", "tree", "river", "music", "chair", "dog", "apple", "house"];
    for (const w of words) await guess(guest, w);
    s = await rooms.getRoomState(guest, r.code);
    expect(s.phase).toBe("reveal");
    const byId = new Map(s.reveal!.results.map((x) => [x.playerId, x]));
    const hostRes = byId.get(s.players[0].id)!;
    const guestRes = byId.get(s.players[1].id)!;
    expect(hostRes.detail).toMatchObject({ hit: true, best: "pancake", guesses: 3, hinted: false });
    expect(hostRes.points).toBeGreaterThan(1000 + 90);
    expect(guestRes.detail).toMatchObject({ hit: false, best: "syrup", rank: 4, guesses: 12, hinted: true, hintCost: HINT_COST });
    expect(guestRes.points).toBe(rankPoints(4) - HINT_COST);
    expect(guestRes.raw).toBe("syrup");
    expect(s.reveal!.extra).toMatchObject({ target: "pancake", category: "Food or drink" });
    // The closest words skip plurals of words already shown (waffles is #2), and keep their real ranks.
    expect((s.reveal!.extra.top as unknown[]).slice(0, 2)).toEqual([{ word: "waffle", rank: 1 }, { word: "cakes", rank: 3 }]);
    expect(s.players.map((p) => p.score)).toEqual([hostRes.points, rankPoints(4) - HINT_COST]);

    // Round 2 runs out of time with a guess or two in: best rank counts, no guesses scores 0.
    await rooms.nextRound(host, r.code);
    await rooms.move(host, r.code, { round: 2, stage: 0, input: "tiger" });
    await rooms.move(host, r.code, { round: 2, stage: 0, input: "piano" });
    await db().execute(sql`update rooms set phase_ends_at = now() - interval '3 seconds' where code = ${r.code}`);
    await expect(rooms.move(guest, r.code, { round: 2, stage: 0, input: "cat" })).rejects.toThrow(/Time's up/);
    s = await rooms.getRoomState(host, r.code);
    expect([s.phase, s.currentRound]).toEqual(["reveal", 2]);
    const tigerRank = packById.get("lion")!.near!.split(" ").indexOf("tiger") + 1;
    const r2 = new Map(s.reveal!.results.map((x) => [x.playerId, x]));
    expect(r2.get(s.players[0].id)).toMatchObject({ points: rankPoints(tigerRank), detail: { best: "tiger", rank: tigerRank, guesses: 2 } });
    expect(r2.get(s.players[1].id)).toMatchObject({ points: 0, detail: { guesses: 0 } });
  });
});
