import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  checkStep,
  cleanWord,
  distancesTo,
  lettersApart,
  planLevels,
  replay,
  scoreLadder,
  STOP,
  UNDO,
  type LadderPuzzle,
} from "@/lib/modes/ladder-core";

process.env.DATABASE_URL ??= "postgres://mashle:mashle@localhost:5432/mashle_ladder";
process.env.SESSION_SECRET ??= "test-secret-test-secret-test-secret";

const pack = JSON.parse(readFileSync("data/packs/ladder.json", "utf8")) as (LadderPuzzle & { words?: Record<string, string> })[];
const dict = pack.find((x) => x.id === "_dict")!.words!;
const puzzles = pack.filter((x) => x.id !== "_dict");
const words = new Map(Object.entries(dict).map(([n, list]) => [Number(n), new Set(list.split(" "))]));
const isWord = (w: string) => words.get(w.length)?.has(w) ?? false;

const cold: LadderPuzzle = { id: "t", start: "cold", end: "warm", par: 4, path: ["cold", "cord", "word", "ward", "warm"] };
const mv = (raw: string) => ({ raw, stage: 0 });

describe("ladder pack", () => {
  it("has a dictionary and at least 300 sound puzzles", () => {
    expect(puzzles.length).toBeGreaterThanOrEqual(300);
    for (const n of [3, 4, 5]) expect(words.get(n)!.size).toBeGreaterThan(300);
    const ids = new Set<string>();
    for (const p of puzzles) {
      expect(ids.has(p.id)).toBe(false);
      ids.add(p.id);
      expect(p.par).toBeGreaterThanOrEqual(3);
      expect(p.par).toBeLessThanOrEqual(6);
      expect(p.path).toHaveLength(p.par + 1);
      expect([p.path[0], p.path[p.par]]).toEqual([p.start, p.end]);
      for (let i = 1; i < p.path.length; i++) {
        expect(lettersApart(p.path[i - 1], p.path[i])).toBe(1);
        expect(isWord(p.path[i])).toBe(true);
      }
    }
  });

  it("mixes word lengths and difficulty", () => {
    const lengths = new Set(puzzles.map((p) => p.start.length));
    expect([...lengths].sort()).toEqual([3, 4, 5]);
    const levels = new Set(puzzles.map((p) => p.level));
    expect([...levels].sort()).toEqual([1, 2, 3]);
  });

  it("par is the true shortest, through any accepted word", () => {
    for (const p of puzzles.slice(0, 60)) {
      const d = distancesTo(p.end, words.get(p.end.length)!);
      expect(d.get(p.start)).toBe(p.par);
    }
  });

  it("leaves rude words out", () => {
    for (const w of ["damn", "crap", "piss", "shit", "fuck", "slut"]) expect(isWord(w)).toBe(false);
    for (const w of ["cold", "warm", "cat", "dog", "bread"]) expect(isWord(w)).toBe(true);
  });
});

describe("ladder rules", () => {
  it("cleans words and counts changed letters", () => {
    expect(cleanWord(" Co-ld! ")).toBe("cold");
    expect(lettersApart("cold", "cord")).toBe(1);
    expect(lettersApart("cold", "warm")).toBe(4);
  });

  it("checks each step with a friendly reason", () => {
    expect(checkStep(cold, [], "CORD", isWord)).toBe("cord");
    expect(() => checkStep(cold, [], "cords", isWord)).toThrow(/Use 4 letters/);
    expect(() => checkStep(cold, [], "cold", isWord)).toThrow(/already on COLD/);
    expect(() => checkStep(cold, [], "word", isWord)).toThrow(/changes 2 letters/);
    expect(() => checkStep(cold, [], "colq", isWord)).toThrow(/isn't in our word list/);
    expect(() => checkStep(cold, ["cord", "word"], "cord", isWord)).toThrow(/already used CORD/);
    expect(() => checkStep(cold, ["cord"], "cold", isWord)).toThrow(/already used COLD/);
    expect(() => checkStep(cold, [], "", isWord)).toThrow(/Type a word/);
  });

  it("replays steps and undos", () => {
    expect(replay([mv("cord"), mv("word"), mv(UNDO), mv("ford"), mv(STOP)])).toEqual(["cord", "ford"]);
    expect(replay([mv(UNDO), mv("cord")])).toEqual(["cord"]);
    expect(replay([{ raw: "cord", stage: 1 }])).toEqual([]);
  });

  it("scores a finished ladder by steps over par and speed", () => {
    const d = () => undefined;
    const par = scoreLadder(cold, ["cord", "word", "ward", "warm"], 0, 90000, d);
    expect([par.points, par.base, par.speed, par.finished]).toEqual([1200, 1000, 200, true]);
    const half = scoreLadder(cold, ["cord", "word", "ward", "warm"], 45000, 90000, d);
    expect(half.points).toBe(1100);
    const long = scoreLadder(cold, ["cord", "card", "ward", "word", "worm", "warm"], 90000, 90000, d);
    expect([long.base, long.speed]).toEqual([800, 0]);
    const veryLong = scoreLadder(cold, Array(12).fill("x").concat("warm"), 90000, 90000, d);
    expect(veryLong.points).toBe(400);
  });

  it("gives partial credit for getting close", () => {
    const dist = distancesTo("warm", words.get(4)!);
    const get = (w: string) => dist.get(w);
    expect(scoreLadder(cold, [], null, 90000, get).points).toBe(0);
    expect(scoreLadder(cold, ["cord"], null, 90000, get)).toMatchObject({ points: 75, away: 3, finished: false });
    expect(scoreLadder(cold, ["cord", "word", "ward"], null, 90000, get)).toMatchObject({ points: 225, away: 1 });
    // The closest word on the ladder counts, even after wandering off.
    expect(scoreLadder(cold, ["cord", "word", "ward", "card"], null, 90000, get).away).toBe(1);
    // A step that gets no closer earns nothing.
    expect(scoreLadder(cold, ["bold"], null, 90000, get).points).toBe(0);
  });

  it("plans easier rounds first", () => {
    for (const n of [6, 8, 10]) {
      const plan = planLevels(n);
      expect(plan).toHaveLength(n);
      expect([...plan].sort()).toEqual(plan);
      expect(plan[0]).toBe(1);
      expect(plan[n - 1]).toBe(3);
    }
  });
});

describe("ladder game", async () => {
  const { db } = await import("@/lib/db");
  const { runMigrations } = await import("@/lib/migrate");
  const rooms = await import("@/lib/rooms");
  const { readToken } = await import("@/lib/auth");
  const { syncModePack } = await import("@/lib/packs");
  type PackItem = import("@/lib/packs").PackItem;

  beforeAll(async () => {
    await runMigrations(db());
    await db().execute(sql`truncate rooms, players, join_attempts, answers, moves cascade`);
    await syncModePack(db(), "ladder", pack as unknown as PackItem[]);
  });
  afterAll(async () => {
    await db().$client.end();
  });

  it("plays a round with steps, refusals, undo, finishing and stopping", async () => {
    const r = await rooms.createRoom({ name: "Host", password: "hunter22", mode: "ladder", rounds: 6 });
    const host = readToken(r.token);
    const j = await rooms.joinRoom(r.code, { name: "Ana", password: "hunter22" });
    const guest = readToken(j.token);
    await rooms.startGame(host, r.code);

    const [{ plan }] = await db().execute<{ plan: string[] }>(sql`select plan from rooms where code = ${r.code}`);
    expect(plan).toHaveLength(6);
    expect(new Set(plan).size).toBe(6);
    const levels = plan.map((id) => puzzles.find((p) => p.id === id)!.level!);
    expect([...levels].sort()).toEqual(levels);
    const p = puzzles.find((x) => x.id === plan[0])!;

    let s = await rooms.getRoomState(host, r.code);
    expect(s.round?.prompt).toEqual({ start: p.start, end: p.end, len: p.start.length, par: p.par });
    expect(s.round?.mine).toEqual({ ladder: [], locked: false });

    const move = (who: typeof host, input: string) => rooms.move(who, r.code, { round: 1, stage: 0, input });
    await expect(move(host, UNDO)).rejects.toThrow(/Nothing to undo/);
    await expect(move(host, p.end)).rejects.toThrow(/changes \d letters|already/);
    await expect(move(host, "zz")).rejects.toThrow(/Use \d letters/);

    // A wrong turn, undone.
    expect(await move(host, p.path[1].toUpperCase())).toMatchObject({ ladder: [p.path[1]], finished: false });
    expect(await move(host, UNDO)).toMatchObject({ ladder: [] });
    s = await rooms.getRoomState(host, r.code);
    expect(s.round?.mine.ladder).toEqual([]);

    for (const w of p.path.slice(1, -1)) await move(host, w);
    s = await rooms.getRoomState(host, r.code);
    expect(s.round?.mine.ladder).toEqual(p.path.slice(1, -1));
    expect(s.round?.yourAnswer).toBeNull();
    const done = await move(host, p.end);
    expect(done).toMatchObject({ finished: true });
    await expect(move(host, p.end)).rejects.toThrow(/already locked in/);
    s = await rooms.getRoomState(host, r.code);
    expect(s.round?.yourAnswer).toBe(p.path.join(" ").toUpperCase());
    expect(s.phase).toBe("playing");

    // The guest takes one step and stops, which ends the round.
    await move(guest, p.path[1]);
    await move(guest, STOP);
    s = await rooms.getRoomState(guest, r.code);
    expect(s.phase).toBe("reveal");
    const byId = new Map(s.reveal!.results.map((x) => [x.playerId, x]));
    const h = byId.get(r.playerId)!;
    expect(h.detail).toMatchObject({ finished: true, steps: p.par, par: p.par, ladder: p.path });
    expect(h.points).toBeGreaterThanOrEqual(1150);
    expect(h.points).toBeLessThanOrEqual(1200);
    const g = byId.get(j.playerId)!;
    expect(g.detail).toMatchObject({ finished: false, away: p.par - 1, stopped: true, ladder: [p.start, p.path[1]] });
    expect(g.points).toBe(Math.round(300 / p.par));
    expect(s.reveal!.extra).toEqual({ path: p.path, par: p.par });
    expect(s.players.find((x) => x.id === r.playerId)!.score).toBe(h.points);

    // Next round: nobody moves, the timer runs out, everyone scores 0.
    await rooms.nextRound(host, r.code);
    s = await rooms.getRoomState(guest, r.code);
    expect([s.phase, s.currentRound]).toEqual(["playing", 2]);
    await db().execute(sql`update rooms set phase_ends_at = now() - interval '5 seconds' where code = ${r.code}`);
    s = await rooms.getRoomState(guest, r.code);
    expect(s.phase).toBe("reveal");
    expect(s.reveal!.results.every((x) => x.points === 0)).toBe(true);
  });
});
