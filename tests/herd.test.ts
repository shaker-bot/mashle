import { sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { buildIndex, groupKeys, herdKey, knownGroup, scoreHerd, type HerdCommon, type HerdItem } from "@/lib/modes/herd-match";

process.env.DATABASE_URL ??= "postgres://mashle:mashle@localhost:5432/mashle_herd";
process.env.SESSION_SECRET ??= "test-secret-test-secret-test-secret";

const PACK = JSON.parse(readFileSync("data/packs/herd.json", "utf8")) as ({ id: string } & Record<string, unknown>)[];
const COMMON = PACK.find((x) => x.id === "_common") as unknown as HerdCommon;
const ITEMS = PACK.filter((x) => !x.id.startsWith("_")) as unknown as HerdItem[];

const FRUIT: HerdItem = { id: "t-fruit", prompt: "Name a red fruit", expected: ["apple", "strawberry"], aliases: [["apple", "red apple"]] };
const DRINK: HerdItem = {
  id: "t-drink",
  prompt: "Something fizzy to drink",
  expected: ["soda"],
  aliases: [["soda", "pop", "soft drink", "fizzy drink"], ["sparkling water", "soda water"]],
};
const CAKE: HerdItem = { id: "t-cake", prompt: "Name a type of cake", expected: ["chocolate"], aliases: [["cheesecake", "cheese cake"]], strip: ["cake"] };

const subs = (...answers: (string | null)[]) => answers.map((raw, i) => ({ playerId: `p${i}`, raw, ms: i * 100 }));
const pts = (r: { scored: { points: number }[] }) => r.scored.map((s) => s.points);

describe("herd matching", () => {
  it("normalises case, filler words, plurals and word order", () => {
    expect(herdKey("A cup of Tea")).toBe(herdKey("tea"));
    expect(herdKey("Apples")).toBe(herdKey("apple"));
    expect(herdKey("Salt & Pepper")).toBe(herdKey("pepper and salt"));
    expect(herdKey("  ice cream ")).toBe(herdKey("icecream"));
    expect(herdKey("carrot cake", ["cake"])).toBe(herdKey("carrot"));
    expect(herdKey("cake", ["cake"])).toBe("cake");
  });

  it("puts synonyms, typos and stripped forms in one group", () => {
    const idx = buildIndex(DRINK, COMMON);
    const soda = knownGroup(idx, "soda");
    expect(soda).toBeTruthy();
    for (const a of ["Pop", "soft drinks", "a fizzy drink", "sofft drink"]) expect(knownGroup(idx, a)).toBe(soda);
    expect(knownGroup(idx, "soda water")).not.toBe(soda);
    expect(knownGroup(buildIndex(FRUIT), "strawbery")).toBe(knownGroup(buildIndex(FRUIT), "strawberries"));
    const cake = buildIndex(CAKE);
    expect(knownGroup(cake, "chocolate cake")).toBe(knownGroup(cake, "Chocolate"));
    expect(knownGroup(cake, "cheese cake")).toBe(knownGroup(cake, "cheesecakes"));
  });

  it("uses the shared alias list, but never fuzzes onto it", () => {
    const idx = buildIndex({ id: "t", prompt: "Something with a screen", expected: ["phone"] }, COMMON);
    expect(knownGroup(idx, "television")).toBe(knownGroup(idx, "TV"));
    expect(knownGroup(idx, "cell phone")).toBe(knownGroup(idx, "phone"));
    expect(knownGroup(idx, "jelly")).toBeNull(); // one letter from "telly", but that's only a shared spelling
  });

  it("merges unknown answers with each other on exact match or a small typo, not on a different word", () => {
    const keys = groupKeys(buildIndex(FRUIT), subs("kumquat", "Kumquats", "kumqat", "pear", "bear", null, "  "));
    expect(keys.get("p0")).toBe(keys.get("p1"));
    expect(keys.get("p0")).toBe(keys.get("p2"));
    expect(keys.get("p3")).not.toBe(keys.get("p4"));
    expect(keys.get("p5")).toBeNull();
    expect(keys.get("p6")).toBeNull();
  });
});

describe("herd scoring", () => {
  it("scores the rules example: 3 apple, 2 cherry", () => {
    const r = scoreHerd(FRUIT, subs("apple", "Apple", "red apples", "cherry", "cherries"));
    expect(pts(r)).toEqual([350, 350, 350, 100, 100]);
    expect(r.groups.map((g) => [g.label, g.playerIds.length, g.herd, g.likely])).toEqual([
      ["Apple", 3, true, true],
      ["Cherry", 2, false, false],
    ]);
  });

  it("gives every tied biggest group the herd bonus", () => {
    const r = scoreHerd(FRUIT, subs("apple", "apple", "raspberry", "raspberry", "tomato"));
    expect(pts(r)).toEqual([250, 250, 200, 200, 0]);
  });

  it("scores lone answers 0 unless they're a likely answer; blanks score 0", () => {
    const r = scoreHerd(FRUIT, subs("strawberry", "cranberry", null));
    expect(pts(r)).toEqual([50, 0, 0]);
    expect(r.scored[2].detail).toEqual({ blank: true });
    expect(r.groups.some((g) => g.herd)).toBe(false);
  });

  it("lets a solo player score for a likely answer", () => {
    expect(pts(scoreHerd(FRUIT, subs("Strawberries")))).toEqual([50]);
    expect(pts(scoreHerd(FRUIT, subs("pomegranate")))).toEqual([0]);
  });

  it("shows a group under its most common spelling, first answer breaking ties", () => {
    const r = scoreHerd(DRINK, subs("pop", "soda", "Soda", "soft drink"));
    expect(r.groups[0].label).toBe("Soda");
    expect(r.groups[0].playerIds).toHaveLength(4);
    const tie = scoreHerd(DRINK, subs("pop", "soda"));
    expect(tie.groups[0].label).toBe("Pop");
  });

  it("puts the group in each player's detail", () => {
    const r = scoreHerd(DRINK, subs("pop", "soda"));
    expect(r.scored[0].detail).toMatchObject({ label: "Pop", size: 2, matches: 1, herd: true, likely: true });
    expect(r.scored[0].points).toBe(250);
  });
});

describe("herd pack", () => {
  it("has at least 300 well-formed prompts", () => {
    expect(ITEMS.length).toBeGreaterThanOrEqual(300);
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    for (const it of ITEMS) {
      expect(typeof it.prompt).toBe("string");
      expect(it.expected.length).toBeGreaterThanOrEqual(1);
      expect(it.expected.length).toBeLessThanOrEqual(3);
      const idx = buildIndex(it, COMMON);
      // Each likely answer is its own group, and every alias spelling finds its own group.
      expect(new Set(it.expected.map((e) => knownGroup(idx, e))).size, it.id).toBe(it.expected.length);
      for (const g of it.aliases ?? []) for (const s of g) expect(knownGroup(idx, s), `${it.id}: ${s}`).toBe(knownGroup(idx, g[0]));
    }
  });
});

describe("herd game flow", () => {
  let db: typeof import("@/lib/db").db;
  beforeAll(async () => {
    ({ db } = await import("@/lib/db"));
    const { runMigrations } = await import("@/lib/migrate");
    await runMigrations(db());
    await db().execute(sql`truncate rooms, players, join_attempts, answers cascade`);
    const { syncModePack } = await import("@/lib/packs");
    await syncModePack(db(), "herd", PACK);
  });
  afterAll(async () => {
    await db().$client.end();
  });

  it("plays a round end to end: groups, scores and reveal", async () => {
    const rooms = await import("@/lib/rooms");
    const { readToken } = await import("@/lib/auth");
    const r = await rooms.createRoom({ name: "Host", password: "hunter22", mode: "herd", rounds: 6 });
    const host = readToken(r.token);
    const ana = readToken((await rooms.joinRoom(r.code, { name: "Ana", password: "hunter22" })).token);
    const bo = readToken((await rooms.joinRoom(r.code, { name: "Bo", password: "hunter22" })).token);
    await rooms.startGame(host, r.code);

    let s = await rooms.getRoomState(ana, r.code);
    expect(s.phase).toBe("playing");
    const [{ plan }] = await db().execute<{ plan: string[] }>(sql`select plan from rooms where code = ${r.code}`);
    expect(plan).toHaveLength(6);
    expect(new Set(plan).size).toBe(6);
    expect(plan.some((id: string) => id.startsWith("_"))).toBe(false);
    const item = ITEMS.find((i) => i.id === plan[0])!;
    expect(s.round?.prompt).toEqual({ prompt: item.prompt }); // no likely answers leak while playing

    const top = item.expected[0];
    await rooms.answer(host, r.code, { round: 1, answer: top });
    await rooms.answer(ana, r.code, { round: 1, answer: ` ${top.toUpperCase()} ` });
    await rooms.answer(bo, r.code, { round: 1, answer: "zzzz something odd" });
    s = await rooms.getRoomState(bo, r.code);
    expect(s.phase).toBe("reveal");

    const byName = new Map(s.players.map((p) => [p.name, p]));
    expect(byName.get("Host")!.score).toBe(250);
    expect(byName.get("Ana")!.score).toBe(250);
    expect(byName.get("Bo")!.score).toBe(0);
    const groups = s.reveal!.extra.groups as { label: string; playerIds: string[]; herd: boolean; likely: boolean; points: number }[];
    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({ herd: true, likely: true, points: 250 });
    expect(groups[0].playerIds.sort()).toEqual([byName.get("Host")!.id, byName.get("Ana")!.id].sort());
    expect(groups[1]).toMatchObject({ label: "Zzzz something odd", herd: false, points: 0 });
    expect(s.reveal!.extra.likely).toEqual(item.expected);

    // Next round: a blank (time runs out) scores nothing and doesn't form a group.
    await rooms.nextRound(host, r.code);
    await rooms.answer(host, r.code, { round: 2, answer: "anything" });
    await db().execute(sql`update rooms set phase_ends_at = now() - interval '1 second' where code = ${r.code}`);
    s = await rooms.getRoomState(host, r.code);
    expect([s.phase, s.currentRound]).toEqual(["reveal", 2]);
    expect((s.reveal!.extra.groups as unknown[]).length).toBe(1);
    expect(s.reveal!.results.filter((x) => x.detail.blank)).toHaveLength(2);
  });
});
