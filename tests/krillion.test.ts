import { describe, expect, it } from "vitest";
import { matchAnswer, scoreRound, type KrillionClue } from "@/lib/modes/krillion";
import { readFileSync } from "node:fs";
import { parseKrillionPack } from "@/lib/modes/krillion-pack";
const pack = parseKrillionPack(readFileSync("data/krillion.txt", "utf8"));
import { answerKey } from "@/lib/text";

const fruit: KrillionClue = {
  id: "t",
  clue: "A fruit that is red",
  answers: {
    "1": ["apple", "strawberry", "cherry"],
    "2": ["pomegranate|pomegranite", "tomato"],
    "3": ["red currant|redcurrant", "fig"],
    "5": ["salmonberry"],
  },
};

describe("matchAnswer", () => {
  it("accepts case, plurals, articles and spacing differences", () => {
    expect(matchAnswer(fruit, "Apples")?.answer).toBe("apple");
    expect(matchAnswer(fruit, "the CHERRIES")?.answer).toBe("cherry");
    expect(matchAnswer(fruit, "Red-currants")?.answer).toBe("red currant");
    expect(matchAnswer(fruit, "tomatoes")?.answer).toBe("tomato");
  });
  it("accepts listed alternate spellings and small typos", () => {
    expect(matchAnswer(fruit, "pomegranite")?.tier).toBe(2);
    expect(matchAnswer(fruit, "strawbery")?.answer).toBe("strawberry");
    expect(matchAnswer(fruit, "salmonbery")?.points).toBe(100);
  });
  it("rejects wrong answers and doesn't fuzz short words", () => {
    expect(matchAnswer(fruit, "banana")).toBeNull();
    expect(matchAnswer(fruit, "fog")).toBeNull();
    expect(matchAnswer(fruit, "")).toBeNull();
  });
});

describe("scoreRound", () => {
  it("scores tiers, gives the room bonus to unique answers, and 0 for invalid or blank", () => {
    const r = scoreRound(fruit, [
      { playerId: "a", raw: "apple" },
      { playerId: "b", raw: "Apples" },
      { playerId: "c", raw: "salmonberry" },
      { playerId: "d", raw: "banana" },
      { playerId: "e", raw: null },
    ]);
    const pts = Object.fromEntries(r.map((x) => [x.playerId, x.points]));
    expect(pts).toEqual({ a: 10, b: 10, c: 115, d: 0, e: 0 });
  });
  it("gives no bonus when only one player answered correctly", () => {
    const r = scoreRound(fruit, [{ playerId: "a", raw: "fig" }, { playerId: "b", raw: "kiwi" }]);
    expect(r[0].points).toBe(60);
  });
});

describe("clue pack", () => {
  it("has unique ids and no answer listed twice in a clue", () => {
    const clues = pack;
    expect(clues.length).toBeGreaterThanOrEqual(50);
    expect(new Set(clues.map((c) => c.id)).size).toBe(clues.length);
    for (const c of clues) {
      const seen = new Set<string>();
      for (const list of Object.values(c.answers))
        for (const entry of list ?? [])
          for (const k of new Set(entry.split("|").map(answerKey))) {
            expect(seen.has(k), `${c.id}: ${entry}`).toBe(false);
            seen.add(k);
          }
      expect(seen.size, `${c.id} needs more answers`).toBeGreaterThanOrEqual(15);
      for (const t of ["1", "2", "3"] as const) expect(c.answers[t]?.length ?? 0, `${c.id} tier ${t}`).toBeGreaterThan(0);
    }
  });
});
