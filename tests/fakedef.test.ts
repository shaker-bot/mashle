import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { Submission } from "@/lib/modes/shared";
import {
  buildBallot,
  maskRude,
  matchesReal,
  POINTS,
  revealOptions,
  scoreBallot,
  tidyFake,
  voteProblem,
  type FakedefItem,
} from "@/lib/modes/fakedef-logic";

process.env.DATABASE_URL ??= "postgres://mashle:mashle@localhost:5432/mashle_fakedef";
process.env.SESSION_SECRET ??= "test-secret-test-secret-test-secret";

const PACK = JSON.parse(readFileSync("data/packs/fakedef.json", "utf8")) as FakedefItem[];
const WORD: FakedefItem = {
  id: "gongoozler",
  word: "gongoozler",
  pos: "noun",
  definition: "A person who enjoys idly watching boats go by on canals.",
};

const sub = (playerId: string, raw: string | null, vote?: string): Submission => ({
  playerId,
  raw,
  moves: vote ? [{ stage: 1, seq: 0, raw: vote, result: {}, final: true, ms: 0 }] : [],
});

describe("fake definitions: pack", () => {
  it("has plenty of clean, short, unique words", () => {
    expect(PACK.length).toBeGreaterThanOrEqual(300);
    expect(new Set(PACK.map((p) => p.id)).size).toBe(PACK.length);
    for (const p of PACK) {
      expect(p.word && p.pos && p.definition).toBeTruthy();
      expect(p.definition.length).toBeLessThanOrEqual(120);
      expect(maskRude(p.definition)).toBe(p.definition);
      expect(maskRude(p.word)).toBe(p.word);
      expect(p.id.startsWith("_")).toBe(false);
    }
  });
});

describe("fake definitions: text", () => {
  it("masks rude words but leaves innocent ones alone", () => {
    expect(maskRude("A shitty little tool")).toBe("A ****** little tool");
    expect(maskRude("Something a BITCH says")).toBe("Something a ***** says");
    expect(maskRude("A cocktail from Scunthorpe or Essex, assessed by Dickens")).toBe("A cocktail from Scunthorpe or Essex, assessed by Dickens");
  });

  it("tidies fakes into dictionary style", () => {
    expect(tidyFake("  a small brass tool!!  ")).toBe("A small brass tool.");
    expect(tidyFake("To hum loudly...")).toBe("To hum loudly.");
    expect(tidyFake("already fine.")).toBe("Already fine.");
    expect(tidyFake("?!")).toBe("?!");
  });

  it("spots fakes that are basically the real definition", () => {
    expect(matchesReal("a person who enjoys idly watching boats go by on canals", WORD.definition)).toBe(true);
    expect(matchesReal("Someone who enjoys watching boats on canals", WORD.definition)).toBe(true);
    expect(matchesReal("a person who watches canal boats", WORD.definition)).toBe(true);
    expect(matchesReal("A small brass tool for measuring rain", WORD.definition)).toBe(false);
    expect(matchesReal("A person who enjoys cheese", WORD.definition)).toBe(false);
    expect(matchesReal("An umbrella", "An umbrella.")).toBe(true);
    expect(matchesReal("A large umbrella for two people", "An umbrella.")).toBe(false);
  });
});

describe("fake definitions: ballot and scoring", () => {
  const subs = [
    sub("p1", "A small brass tool for measuring rain"),
    sub("p2", "a small  brass tool for measuring RAIN."),
    sub("p3", "Someone who enjoys watching boats on canals"),
    sub("p4", "A goose that honks at night"),
    sub("p5", null),
  ];

  it("merges identical fakes, folds near-real ones into the real one, and keeps a stable order", () => {
    const b = buildBallot(WORD, subs);
    expect(b).toHaveLength(3);
    const real = b.find((o) => o.real)!;
    expect(real.authors).toEqual(["p3"]);
    const brass = b.find((o) => o.text.includes("brass"))!;
    expect(brass.authors).toEqual(["p1", "p2"]);
    // Same order whatever order the submissions come in, and ids don't reveal which one is real.
    expect(buildBallot(WORD, [...subs].reverse()).map((o) => o.id)).toEqual(b.map((o) => o.id));
    expect(b.every((o) => /^[0-9a-f]{10}$/.test(o.id))).toBe(true);
    // A different word or room shuffles differently (checked over a few words so a coincidence can't fail it).
    const orders = new Set(PACK.slice(0, 8).map((w) => buildBallot(w, subs).map((o) => (o.real ? "R" : o.text[2])).join("")));
    expect(orders.size).toBeGreaterThan(1);
  });

  it("refuses votes for your own fake or for something not on the ballot", () => {
    const b = buildBallot(WORD, subs);
    const brass = b.find((o) => o.text.includes("brass"))!;
    const real = b.find((o) => o.real)!;
    expect(voteProblem(b, "p1", brass.id)).toMatch(/yours/);
    expect(voteProblem(b, "p2", brass.id)).toMatch(/yours/);
    expect(voteProblem(b, "p3", brass.id)).toBeNull();
    expect(voteProblem(b, "p3", real.id)).toBeNull(); // knowing the word doesn't stop you voting for it
    expect(voteProblem(b, "p5", "nope")).toMatch(/isn't on the ballot/);
  });

  it("scores spotting, fooling and knowing", () => {
    const b = buildBallot(WORD, subs);
    const id = (f: (o: (typeof b)[number]) => boolean) => b.find(f)!.id;
    const real = id((o) => o.real);
    const brass = id((o) => o.text.includes("brass"));
    const goose = id((o) => o.text.includes("goose"));
    const voted = [
      sub("p1", subs[0].raw, real),
      sub("p2", subs[1].raw, goose),
      sub("p3", subs[2].raw, brass),
      sub("p4", subs[3].raw, brass),
      sub("p5", null, brass),
    ];
    const s = Object.fromEntries(scoreBallot(WORD, voted).map((r) => [r.playerId, r]));
    expect(s.p1.points).toBe(POINTS.spotted + 3 * POINTS.fooled);
    expect(s.p2.points).toBe(3 * POINTS.fooled);
    expect(s.p3.points).toBe(POINTS.knewIt);
    expect(s.p4.points).toBe(POINTS.fooled);
    expect(s.p5.points).toBe(0);
    expect(s.p1.detail).toMatchObject({ votedReal: true, fooled: 3, knewIt: false });
    expect(s.p3.detail).toMatchObject({ knewIt: true, option: real });

    const opts = revealOptions(WORD, scoreBallot(WORD, voted));
    expect(opts[0]).toMatchObject({ real: true, text: WORD.definition, authors: ["p3"], voters: ["p1"] });
    expect(opts[1]).toMatchObject({ real: false, authors: ["p1", "p2"], voters: ["p3", "p4", "p5"] });
    expect(opts[2]).toMatchObject({ real: false, authors: ["p4"], voters: ["p2"] });
  });

  it("ignores a vote for your own fake if one slips through", () => {
    const b = buildBallot(WORD, subs);
    const brass = b.find((o) => o.text.includes("brass"))!.id;
    const s = scoreBallot(WORD, [sub("p1", subs[0].raw, brass), sub("p4", subs[3].raw)]);
    expect(s.every((r) => r.points === 0)).toBe(true);
  });

  it("gives nothing for picking the real one when there were no fakes", () => {
    const real = buildBallot(WORD, [sub("p1", null)])[0];
    expect(scoreBallot(WORD, [sub("p1", null, real.id)])[0].points).toBe(0);
  });
});

describe("fake definitions: a game through the rooms API", async () => {
  const { db } = await import("@/lib/db");
const { runMigrations } = await import("@/lib/migrate");
  const rooms = await import("@/lib/rooms");
  const { readToken } = await import("@/lib/auth");
  const { syncModePack } = await import("@/lib/packs");

  beforeAll(async () => {
    await runMigrations(db());
    await db().execute(sql`truncate rooms, players, join_attempts, answers, moves cascade`);
    await syncModePack(db(), "fakedef", PACK);
  });
  afterAll(async () => {
    await db().$client.end();
  });

  async function setup() {
    const r = await rooms.createRoom({ name: "Host", password: "hunter22", mode: "fakedef", rounds: 6 });
    const host = readToken(r.token)!;
    const ana = readToken((await rooms.joinRoom(r.code, { name: "Ana", password: "hunter22" })).token)!;
    const bo = readToken((await rooms.joinRoom(r.code, { name: "Bo", password: "hunter22" })).token)!;
    await rooms.startGame(host, r.code);
    // Deal a known word for every round.
    await db().execute(sql`update rooms set plan = ${JSON.stringify(Array(6).fill("gongoozler"))}::jsonb where code = ${r.code}`);
    return { code: r.code, host, ana, bo };
  }

  it("writes, votes in a second stage, scores and reveals", async () => {
    const { code, host, ana, bo } = await setup();
    let s = await rooms.getRoomState(host, code);
    expect([s.phase, s.round?.stage, s.round?.stageSeconds]).toEqual(["playing", 0, 75]);
    expect(s.round?.prompt).toEqual({ word: "gongoozler", pos: "noun" });
    expect(s.round?.mine).toEqual({});
    await expect(rooms.move(host, code, { round: 1, stage: 0, input: "x" })).rejects.toThrow(/definition in the box/);

    await rooms.answer(host, code, { round: 1, answer: "A small brass tool for measuring rain" });
    await rooms.answer(ana, code, { round: 1, answer: "a small brass tool for measuring rain" });
    s = await rooms.getRoomState(bo, code);
    expect([s.round?.stage, s.round?.answeredCount]).toEqual([0, 2]);
    // The last answer moves the round straight on to the vote.
    await rooms.answer(bo, code, { round: 1, answer: "Someone who enjoys watching boats on canals" });
    s = await rooms.getRoomState(host, code);
    expect([s.phase, s.round?.stage, s.round?.stageSeconds, s.round?.answeredCount]).toEqual(["playing", 1, 40, 0]);
    expect(new Date(s.phaseEndsAt!).getTime() - Date.now()).toBeGreaterThan(35_000);
    await expect(rooms.answer(host, code, { round: 1, answer: "late" })).rejects.toThrow();

    const ballot = s.round!.mine.ballot as { id: string; text: string; mine: boolean }[];
    expect(ballot).toHaveLength(2);
    expect(Object.keys(ballot[0]).sort()).toEqual(["id", "mine", "text"]);
    const brass = ballot.find((o) => o.text.includes("brass"))!;
    const real = ballot.find((o) => !o.text.includes("brass"))!;
    expect(real.text).toMatch(/canals/);
    expect(brass.mine).toBe(true);
    expect(real.mine).toBe(false);
    // Everyone sees the same order on every refresh.
    const again = await rooms.getRoomState(bo, code);
    expect((again.round!.mine.ballot as { id: string }[]).map((o) => o.id)).toEqual(ballot.map((o) => o.id));
    expect((again.round!.mine.ballot as { mine: boolean }[]).every((o) => !o.mine)).toBe(true);

    await expect(rooms.move(host, code, { round: 1, stage: 1, input: brass.id })).rejects.toThrow(/yours/);
    await expect(rooms.move(host, code, { round: 1, stage: 1, input: "abc" })).rejects.toThrow(/isn't on the ballot/);
    await expect(rooms.move(host, code, { round: 1, stage: 0, input: real.id })).rejects.toThrow(/part of the round is over/);
    expect(await rooms.move(host, code, { round: 1, stage: 1, input: real.id })).toEqual({ vote: real.id });
    await expect(rooms.move(host, code, { round: 1, stage: 1, input: real.id })).rejects.toThrow(/already done/);
    s = await rooms.getRoomState(host, code);
    expect([s.round?.stage, s.round?.answeredIds]).toEqual([1, [s.you.id]]);
    expect(s.round?.mine.vote).toBe(real.id);

    await rooms.move(ana, code, { round: 1, stage: 1, input: real.id });
    await rooms.move(bo, code, { round: 1, stage: 1, input: brass.id });
    s = await rooms.getRoomState(host, code);
    expect(s.phase).toBe("reveal");
    const pts = Object.fromEntries(s.players.map((p) => [p.name, p.score]));
    expect(pts).toEqual({ Host: 750, Ana: 750, Bo: 100 });
    const ids = Object.fromEntries(s.players.map((p) => [p.name, p.id]));
    const opts = s.reveal!.extra.options as { text: string; real: boolean; authors: string[]; voters: string[] }[];
    expect(s.reveal!.extra.definition).toMatch(/canals/);
    expect(opts[0]).toMatchObject({ real: true, authors: [ids.Bo] });
    expect([...opts[0].voters].sort()).toEqual([ids.Host, ids.Ana].sort());
    expect(opts[1]).toMatchObject({ real: false, voters: [ids.Bo] });
    expect([...opts[1].authors].sort()).toEqual([ids.Host, ids.Ana].sort());
  });

  it("moves through both stages on the timer when nobody acts", async () => {
    const { code, host, bo } = await setup();
    await rooms.answer(host, code, { round: 1, answer: "A shitty kind of hat" });
    await db().execute(sql`update rooms set phase_ends_at = now() - interval '1 second' where code = ${code}`);
    let s = await rooms.getRoomState(bo, code);
    expect([s.phase, s.currentRound, s.round?.stage]).toEqual(["playing", 1, 1]);
    const ballot = s.round!.mine.ballot as { id: string; text: string }[];
    expect(ballot.map((o) => o.text)).toContain("A ****** kind of hat.");
    await rooms.move(bo, code, { round: 1, stage: 1, input: ballot.find((o) => o.text.includes("hat"))!.id });

    await db().execute(sql`update rooms set phase_ends_at = now() - interval '1 second' where code = ${code}`);
    s = await rooms.getRoomState(bo, code);
    expect([s.phase, s.currentRound]).toEqual(["reveal", 1]);
    expect(Object.fromEntries(s.players.map((p) => [p.name, p.score]))).toEqual({ Host: 250, Ana: 0, Bo: 0 });

    await rooms.nextRound(host, code);
    s = await rooms.getRoomState(bo, code);
    expect([s.phase, s.currentRound, s.round?.stage, s.round?.stageSeconds]).toEqual(["playing", 2, 0, 75]);
    expect(s.round?.yourAnswer).toBeNull();
  });
});
