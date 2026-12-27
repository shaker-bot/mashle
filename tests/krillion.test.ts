import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  krillionKey,
  matchAnswer,
  scoreRound,
  unmatchedOpenGuess,
  TIERS,
  type KrillionClue,
} from "@/lib/modes/krillion";
import { parseKrillionPack } from "@/lib/modes/krillion-pack";

const pack = parseKrillionPack(readFileSync("data/krillion.txt", "utf8"));
const clue = (id: string) => {
  const found = pack.find((c) => c.id === id);
  if (!found) throw new Error(`missing clue ${id}`);
  return found;
};

const fruit: KrillionClue = {
  id: "t",
  clue: "A fruit that is red",
  answers: {
    "1": [{ spelling: "apple", aliases: [] }, { spelling: "strawberry", aliases: [] }, { spelling: "cherry", aliases: [] }],
    "3": [{ spelling: "pomegranate", aliases: ["pomegranite"] }, { spelling: "tomato", aliases: [] }],
    "4": [{ spelling: "red currant", aliases: ["redcurrant"] }, { spelling: "fig", aliases: [] }],
    "6": [{ spelling: "salmonberry", aliases: [], note: "krillion" }],
  },
};

describe("official tiers", () => {
  it("uses the six Krillion names and points, including Too Clever at 15", () => {
    expect(TIERS.map((t) => [t.tier, t.name, t.points])).toEqual([
      [1, "Plankton", 10],
      [2, "Too Clever", 15],
      [3, "Schooler", 30],
      [4, "Rare", 60],
      [5, "Deep Cut", 85],
      [6, "One in a Krillion", 100],
    ]);
  });
});

describe("matchAnswer", () => {
  it("accepts case, plurals, articles and spacing differences", () => {
    expect(matchAnswer(fruit, "Apples")?.answer).toBe("apple");
    expect(matchAnswer(fruit, "the CHERRIES")?.answer).toBe("cherry");
    expect(matchAnswer(fruit, "Red-currants")?.answer).toBe("red currant");
    expect(matchAnswer(fruit, "tomatoes")?.answer).toBe("tomato");
  });
  it("accepts listed aliases and small typos", () => {
    expect(matchAnswer(fruit, "pomegranite")?.tier).toBe(3);
    expect(matchAnswer(fruit, "strawbery")?.answer).toBe("strawberry");
    expect(matchAnswer(fruit, "salmonbery")?.points).toBe(100);
  });
  it("rejects wrong answers and doesn't fuzz short words", () => {
    expect(matchAnswer(fruit, "banana")).toBeNull();
    expect(matchAnswer(fruit, "fog")).toBeNull();
    expect(matchAnswer(fruit, "")).toBeNull();
  });
  it("matches cookie-style plurals that the old stemmer turned into cooky", () => {
    const dessert = clue("a-dessert");
    expect(matchAnswer(dessert, "cookies")?.answer).toBe("cookie");
    expect(matchAnswer(dessert, "brownies")?.answer).toBe("brownie");
    const breakfast = clue("something-people-eat-for-breakfast");
    expect(matchAnswer(breakfast, "smoothies")?.answer).toBe("smoothie");
    const dogs = clue("a-breed-of-dog");
    expect(matchAnswer(dogs, "yorkies")?.answer).toBe("yorkshire terrier");
  });
  it("does not rewrite a nearby listed answer as the guess", () => {
    const mammal = clue("a-mammal");
    expect(matchAnswer(mammal, "moose")).toBeNull();
    expect(matchAnswer(mammal, "house")).toBeNull();
    expect(matchAnswer(clue("a-us-state"), "washington dc")).toBeNull();
    expect(matchAnswer(clue("a-pixar-movie"), "toy story 5")).toBeNull();
  });
  it("accepts full names, nicknames and spoken aliases from the pack", () => {
    expect(matchAnswer(clue("a-famous-painter"), "claude monet")?.answer).toBe("monet");
    expect(matchAnswer(clue("a-famous-painter"), "vincent van gogh")?.answer).toBe("van gogh");
    expect(matchAnswer(clue("a-country-in-europe"), "great britain")?.answer).toBe("united kingdom");
    expect(matchAnswer(clue("a-country-in-europe"), "uk")?.answer).toBe("united kingdom");
    expect(matchAnswer(clue("a-city-in-the-united-states"), "washington dc")?.answer).toBe("washington");
    expect(matchAnswer(clue("a-sandwich"), "pb and j")?.answer).toBe("peanut butter and jelly");
    expect(matchAnswer(clue("a-citrus-fruit"), "mandarin orange")?.answer).toBe("mandarin");
    expect(matchAnswer(clue("a-us-state"), "cali")?.answer).toBe("california");
  });
});

describe("unmatchedOpenGuess", () => {
  it("marks an unmatched open-clue guess for a later judge and leaves closed clues alone", () => {
    const mammal = clue("a-mammal");
    expect(matchAnswer(mammal, "raccoon")).toBeNull();
    expect(unmatchedOpenGuess(mammal, "raccoon")).toEqual({
      clueId: "a-mammal",
      raw: "raccoon",
      key: "raccoon",
    });
    expect(unmatchedOpenGuess(mammal, "dog")).toBeNull();
    expect(unmatchedOpenGuess(clue("a-us-state"), "columbia")).toBeNull();
    expect(unmatchedOpenGuess(mammal, "")).toBeNull();
  });
});

describe("scoreRound", () => {
  it("scores official tier points only, with no room-uniqueness bonus", () => {
    const r = scoreRound(fruit, [
      { playerId: "a", raw: "apple" },
      { playerId: "b", raw: "Apples" },
      { playerId: "c", raw: "salmonberry" },
      { playerId: "d", raw: "banana" },
      { playerId: "e", raw: null },
    ]);
    const pts = Object.fromEntries(r.map((x) => [x.playerId, x.points]));
    expect(pts).toEqual({ a: 10, b: 10, c: 100, d: 0, e: 0 });
    expect(r.every((x) => x.bonus === 0)).toBe(true);
  });
  it("keeps a unique apple at 10", () => {
    const r = scoreRound(fruit, [{ playerId: "a", raw: "apple" }, { playerId: "b", raw: "kiwi" }]);
    expect(r[0].points).toBe(10);
  });
});

describe("clue pack", () => {
  it("parses aliases, six tiers, closed-world flags, notes and deny lists", () => {
    const parsed = parseKrillionPack(`
## A US state
closed
1: california | cali, texas
deny: columbia, washington dc

## A mammal
1: dog
2: human {too-clever}
6: platypus {krillion}
`);
    expect(parsed[0]).toMatchObject({ id: "a-us-state", closed: true, deny: ["columbia", "washington dc"] });
    expect(parsed[0].answers["1"]?.[0]).toEqual({ spelling: "california", aliases: ["cali"] });
    expect(parsed[1].answers["2"]?.[0]).toEqual({ spelling: "human", aliases: [], note: "too-clever" });
    expect(parsed[1].answers["6"]?.[0]).toEqual({ spelling: "platypus", aliases: [], note: "krillion" });
  });

  it("has unique ids and no answer listed twice in a clue", () => {
    expect(pack.length).toBeGreaterThanOrEqual(50);
    expect(new Set(pack.map((c) => c.id)).size).toBe(pack.length);
    for (const c of pack) {
      const owners = new Map<string, string>();
      for (const list of Object.values(c.answers)) {
        for (const entry of list ?? []) {
          const answer = typeof entry === "string" ? entry.split("|")[0].trim() : entry.spelling;
          const texts = typeof entry === "string" ? entry.split("|") : [entry.spelling, ...entry.aliases];
          for (const key of new Set(texts.map((t) => krillionKey(t.trim())).filter(Boolean))) {
            const prev = owners.get(key);
            expect(!prev || prev === answer, `${c.id}: ${answer}`).toBe(true);
            owners.set(key, answer);
          }
        }
      }
      expect(owners.size, `${c.id} needs more answers`).toBeGreaterThanOrEqual(15);
      expect(c.answers["1"]?.length ?? 0, `${c.id} tier 1`).toBeGreaterThan(0);
      expect(c.answers["3"]?.length ?? 0, `${c.id} tier 3`).toBeGreaterThan(0);
    }
  });

  it("mechanically remaps old 100-point rows to Deep Cut and leaves Too Clever optional", () => {
    const bird = clue("a-bird");
    expect(matchAnswer(bird, "wren")?.tier).toBe(5);
    expect(matchAnswer(bird, "wren")?.points).toBe(85);
    expect(pack.every((c) => (c.answers["6"]?.length ?? 0) <= 1)).toBe(true);
    expect(clue("a-us-state").closed).toBe(true);
    expect(clue("a-canadian-province-or-territory").closed).toBe(true);
  });
});
