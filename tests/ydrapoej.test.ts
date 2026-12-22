import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { answerKey } from "@/lib/text";
import { act, advance, newGame, viewFor, type Ctx, type GameState } from "@/lib/ydrapoej/game";
import { isCorrect } from "@/lib/ydrapoej/judge";
import { parseBoards } from "@/lib/ydrapoej/pack";

process.env.DATABASE_URL ??= "postgres://mashle:mashle@localhost:5432/mashle";
process.env.SESSION_SECRET ??= "test-secret-test-secret-test-secret";

const boards = readdirSync("data/ydrapoej").flatMap((f) => parseBoards(readFileSync(`data/ydrapoej/${f}`, "utf8")));
const byId = Object.fromEntries(boards.map((b) => [b.id, b]));

describe("the boards", () => {
  it("have unique ids, titles and clues", () => {
    expect(boards.length).toBeGreaterThanOrEqual(20);
    expect(new Set(boards.map((b) => b.id)).size).toBe(boards.length);
    expect(new Set(boards.map((b) => b.title)).size).toBe(boards.length);
    // Short symbol and flag clues ("O", "Canada") only make sense with their category.
    const clues = boards.flatMap((b) => b.categories.flatMap((c) => c.clues.map((q) => `${c.name}: ${q.text}`)));
    expect(clues.filter((q, i) => clues.indexOf(q) !== i)).toEqual([]);
  });

  it("don't give the shown answer away in the clue, and accept it", () => {
    const leaks: string[] = [];
    for (const b of boards) {
      for (const q of [...b.categories.flatMap((c) => c.clues), b.final.clue]) {
        const words = ` ${q.text.toLowerCase().replace(/[^a-z0-9]+/g, " ")} `;
        const answer = q.answers[0].toLowerCase().replace(/^the /, "").replace(/[^a-z0-9]+/g, " ").trim();
        if (answer.length > 3 && words.includes(` ${answer} `)) leaks.push(`${b.id}: ${q.text} => ${q.answers[0]}`);
        for (const a of q.answers) expect(isCorrect(q.answers, a), a).toBe(true);
        expect(answerKey(q.answers[0])).not.toBe("");
      }
    }
    expect(leaks).toEqual([]);
  });

  it("report mistakes in the file", () => {
    expect(() => parseBoards("# a | show | T | B\n## C\n- clue with no answer")).toThrow(/line 3/);
    expect(() => parseBoards("# a | show | T | B\n## C\n- x => y")).toThrow(/categories/);
  });
});

describe("judging", () => {
  it("takes answers with or without the question form, and small typos", () => {
    for (const a of ["Cleopatra", "who is cleopatra?", "Who's Cleopatra", "cleopatre"]) expect(isCorrect(["Cleopatra"], a), a).toBe(true);
    expect(isCorrect(["Cleopatra"], "Caesar")).toBe(false);
    expect(isCorrect(["Whatta Man"], "whatta man")).toBe(true);
  });
  it("is strict about numbers, short words and C++", () => {
    expect(isCorrect(["1024"], "1,024")).toBe(true);
    expect(isCorrect(["1960s"], "1950s")).toBe(false);
    expect(isCorrect(["Mars"], "Mary")).toBe(false);
    expect(isCorrect(["C++"], "C")).toBe(false);
    expect(isCorrect(["C++"], "c++")).toBe(true);
    expect(isCorrect(["C++"], "what is ???")).toBe(false);
  });
});

/** A game with a clock we can move. Daily Doubles are placed by hand. */
function setup(players = ["a", "b", "c"], ids = ["history"]) {
  const ctx: Ctx = { now: 1_000_000, players, boards: byId, rand: () => 0 };
  const s: GameState = newGame(ids, ctx);
  s.boards.forEach((b) => (b.doubles = ["5-4"]));
  const right = () => byId[s.boards[s.at].id].categories[s.live!.c].clues[s.live!.r].answers[0];
  const tick = (ms: number) => {
    ctx.now += ms;
    return advance(s, ctx);
  };
  const go = (p: string, action: Parameters<typeof act>[3]) => act(s, p, p === "a", action, ctx);
  const openBuzzers = () => tick(s.live!.openAt - ctx.now);
  return { s, ctx, right, tick, go, openBuzzers };
}

describe("the rules", () => {
  it("lets only the picker pick, and only the first buzz answer", () => {
    const { s, go, right, openBuzzers, ctx } = setup();
    expect(s.picker).toBe("a");
    expect(() => go("b", { type: "pick", c: 0, r: 1 })).toThrow(/someone else/);
    go("a", { type: "pick", c: 0, r: 1 });
    expect(() => go("b", { type: "buzz" })).toThrow(/Too early/);
    openBuzzers();
    go("b", { type: "buzz" });
    go("c", { type: "buzz" });
    expect(s.live!.buzzed).toBe("b");
    expect(() => go("c", { type: "answer", text: right() })).toThrow(/moved on/);
    expect(viewFor(s, "c", ctx).live!.answer).toBeNull();
    go("b", { type: "answer", text: right() });
    expect([s.step, s.scores.b, s.picker]).toEqual(["result", 400, "b"]);
    go("b", { type: "next" });
    expect(s.step).toBe("pick");
    expect(() => go("b", { type: "pick", c: 0, r: 1 })).toThrow(/played/);
  });

  it("takes points for a miss, reopens the buzzers, and ends when everyone has missed", () => {
    const { s, go, openBuzzers, tick } = setup(["a", "b"]);
    go("a", { type: "pick", c: 1, r: 0 });
    openBuzzers();
    go("a", { type: "buzz" });
    go("a", { type: "answer", text: "nonsense" });
    expect([s.step, s.scores.a]).toEqual(["clue", -200]);
    openBuzzers();
    expect(() => go("a", { type: "buzz" })).toThrow(/already tried/);
    go("b", { type: "buzz" });
    tick(20_000);
    expect([s.step, s.scores.b, s.picker]).toEqual(["result", -200, "a"]);
  });

  it("lets the host overrule a miss", () => {
    const { s, go, openBuzzers } = setup(["a", "b"]);
    go("a", { type: "pick", c: 1, r: 0 });
    openBuzzers();
    go("b", { type: "buzz" });
    go("b", { type: "answer", text: "close enough" });
    openBuzzers();
    go("a", { type: "buzz" });
    go("a", { type: "answer", text: "nonsense" });
    expect(() => go("b", { type: "accept", player: "b" })).toThrow(/Only the host/);
    go("a", { type: "accept", player: "b" });
    expect([s.scores.b, s.picker]).toEqual([200, "b"]);
    expect(() => go("a", { type: "accept", player: "b" })).toThrow();
    expect(s.scores.b).toBe(200);
  });

  it("runs a Daily Double for the picker alone and keeps the clue hidden during the bet", () => {
    const { s, go, right, ctx } = setup();
    s.scores.a = 3000;
    go("a", { type: "pick", c: 5, r: 4 });
    expect(s.step).toBe("wager");
    expect(viewFor(s, "b", ctx).live).toMatchObject({ daily: true, text: null, answer: null });
    expect(() => go("a", { type: "wager", amount: 3001 })).toThrow(/whole number/);
    go("a", { type: "wager", amount: 3000 });
    expect(() => go("b", { type: "answer", text: right() })).toThrow();
    go("a", { type: "answer", text: right() });
    expect(s.scores.a).toBe(6000);
  });

  it("never shows where the Daily Doubles are", () => {
    const { s, ctx } = setup();
    expect(JSON.stringify(viewFor(s, "a", ctx))).not.toMatch(/doubles|5-4/);
  });

  it("plays itself to the end when nobody does anything", () => {
    const { s, tick } = setup(["a", "b"], ["history", "math"]);
    let steps = 0;
    while (s.step !== "done" && steps++ < 500) tick(60_000);
    expect(s.step).toBe("done");
    expect(s.boards.map((b) => b.done.length)).toEqual([30, 30]);
  });

  it("scores the Final from secret bets", () => {
    const { s, go, ctx } = setup(["a", "b"]);
    s.scores = { a: 5000, b: -400 };
    go("a", { type: "skipBoard" });
    expect(viewFor(s, "a", ctx).final).toMatchObject({ category: "Famous Documents", text: null, answer: null });
    go("a", { type: "wager", amount: 5000 });
    expect(viewFor(s, "b", ctx).final).toMatchObject({ inIds: ["a"], you: {}, results: [] });
    expect(() => go("b", { type: "wager", amount: 1001 })).toThrow();
    go("b", { type: "wager", amount: 1000 });
    expect(s.step).toBe("finalAnswer");
    go("a", { type: "answer", text: "the constitution" });
    go("b", { type: "answer", text: "what is the magna carta?" });
    expect([s.step, s.scores]).toEqual(["done", { a: 0, b: 600 }]);
    go("a", { type: "accept", player: "a" });
    expect(s.scores.a).toBe(10000);
  });

  it("carries on when the picker or the answering player leaves", () => {
    const { s, go, openBuzzers, tick, ctx } = setup();
    go("a", { type: "pick", c: 0, r: 0 });
    openBuzzers();
    go("b", { type: "buzz" });
    ctx.players = ["c"];
    tick(1);
    expect([s.step, s.picker, s.live!.buzzed]).toEqual(["clue", "c", null]);
  });

  it("gives the second board double values and its first pick to last place", () => {
    const { s, go, ctx } = setup(["a", "b"], ["history", "math"]);
    s.scores = { a: 900, b: 100 };
    go("a", { type: "skipBoard" });
    expect([s.at, s.picker, viewFor(s, "a", ctx).values]).toEqual([1, "b", [400, 800, 1200, 1600, 2000]]);
  });
});

describe("rooms", async () => {
  const { db } = await import("@/lib/db");
const { runMigrations } = await import("@/lib/migrate");
  const rooms = await import("@/lib/rooms");
  const y = await import("@/lib/ydrapoej/rooms");
  const { syncModePack } = await import("@/lib/packs");
  const { readToken } = await import("@/lib/auth");

  beforeAll(async () => {
    await runMigrations(db());
    await syncModePack(db(), "ydrapoej", boards.map((b) => ({ ...b })));
    await db().execute(sql`delete from used_items where mode = 'ydrapoej'`);
  });
  afterAll(async () => {
    await db().execute(sql`delete from pack_items where mode = 'ydrapoej'`);
    await db().$client.end();
  });

  async function room() {
    const h = await y.createYdraRoom({ name: "Host", password: "hunter22" });
    const j = await rooms.joinRoom(h.code, { name: "Ana", password: "hunter22" });
    expect(j.kind).toBe("ydrapoej");
    return { code: h.code, host: readToken(h.token), guest: readToken(j.token) };
  }

  it("plays from lobby to final and back", async () => {
    const { code, host, guest } = await room();
    await expect(y.ydraAct(guest, code, { type: "start" })).rejects.toThrow(/Only the host/);
    await expect(y.ydraAct(host, code, { type: "settings", boards: 1, picks: ["nope"] })).rejects.toThrow(/from the list/);
    let s = await y.ydraAct(host, code, { type: "settings", boards: 2, picks: ["math"] });
    expect(s.pickTitles).toEqual(["Do the Math"]);
    s = await y.ydraAct(host, code, { type: "start" });
    expect([s.phase, s.game!.title, s.game!.boardCount]).toEqual(["playing", "Do the Math", 2]);
    await expect(rooms.joinRoom(code, { name: "Late", password: "hunter22" })).rejects.toThrow(/already started/);
    expect((await y.listBoards(host, code)).filter((b) => b.played)).toHaveLength(2);

    await y.ydraAct(host, code, { type: "skipBoard" });
    await y.ydraAct(host, code, { type: "skipBoard" });
    for (const p of [host, guest]) await y.ydraAct(p, code, { type: "wager", amount: 100 });
    for (const p of [host, guest]) s = await y.ydraAct(p, code, { type: "answer", text: "zzz" });
    expect([s.phase, s.players.map((p) => p.score)]).toEqual(["finished", [-100, -100]]);
    s = await y.ydraAct(host, code, { type: "again" });
    expect([s.phase, s.game]).toEqual(["lobby", null]);
  });

  it("gives simultaneous buzzes to exactly one player", async () => {
    const { code, host, guest } = await room();
    const s = await y.ydraAct(host, code, { type: "start" });
    await db().execute(sql`update ydrapoej_games set state = jsonb_set(state, '{boards,0,doubles}', '[]') where room_code = ${code}`);
    const picker = s.game!.picker === host!.player ? host : guest;
    await y.ydraAct(picker, code, { type: "pick", c: 0, r: 0 });
    await db().execute(sql`update ydrapoej_games set state = jsonb_set(state, '{live,openAt}', '0') where room_code = ${code}`);
    const [a, b] = await Promise.all([host, guest].map((p) => y.ydraAct(p, code, { type: "buzz" })));
    expect(a.game!.step).toBe("answer");
    expect(a.game!.live!.buzzed).toBe(b.game!.live!.buzzed);
  });

  it("keeps the two kinds of room apart, but shares leaving", async () => {
    const { code, host, guest } = await room();
    await expect(rooms.getRoomState(host, code)).rejects.toMatchObject({ status: 421 });
    await expect(rooms.updateSettings(host, code, { mode: "herd" })).rejects.toMatchObject({ status: 421 });
    await expect(rooms.createRoom({ name: "X", password: "hunter22", mode: "ydrapoej", rounds: 6 })).rejects.toThrow(/game mode/);
    await rooms.leaveRoom(host, code);
    expect((await y.getYdraState(guest, code)).you.isHost).toBe(true);
  });

  it("deals every board once before repeating", async () => {
    await db().execute(sql`delete from used_items where mode = 'ydrapoej'`);
    const seen = new Set<string>();
    for (let i = 0; i < boards.length; i++) {
      const { code, host } = await room();
      seen.add((await y.ydraAct(host, code, { type: "start" })).game!.title);
    }
    expect(seen.size).toBe(boards.length);
  });
});
