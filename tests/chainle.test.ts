import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { isFormOf, judge, kindOf, roundMix, type ChainlePuzzle } from "@/lib/modes/chainle";

const pack: ChainlePuzzle[] = JSON.parse(readFileSync("data/chainle.json", "utf8"));
const pizza = pack.find((p) => p.id === "pizza-pasta")!;

describe("judge", () => {
  it("scores listed words and gives the full 1000 to the best link", () => {
    expect(judge(pizza, "Cheese")).toMatchObject({ kind: "scored", word: "cheese" });
    expect(judge(pizza, pizza.best)).toMatchObject({ kind: "scored", points: 1000 });
  });
  it("accepts plurals and one-letter typos on longer words", () => {
    const sauce = judge(pizza, "sauce");
    expect(judge(pizza, "sauces")).toMatchObject({ kind: "scored" });
    expect(judge(pizza, "spagetti")).toMatchObject({ kind: "scored", word: "spaghetti" });
    expect(sauce.kind).toBe("scored");
  });
  it("gives 0 for clue words, far-off words, several words and blanks", () => {
    expect(judge(pizza, "pizzas").kind).toBe("clue");
    expect(judge(pizza, "parliament").kind).toBe("far");
    expect(judge(pizza, "tomato sauce").kind).toBe("invalid");
    expect(judge(pizza, null).kind).toBe("invalid");
  });
});

describe("pack", () => {
  it("is well formed", () => {
    expect(new Set(pack.map((p) => p.id)).size).toBe(pack.length);
    for (const p of pack) {
      expect(p.clues.length).toBeGreaterThanOrEqual(1);
      expect(p.clues.length).toBeLessThanOrEqual(3);
      expect(p.answers[p.best], p.id).toBe(1000);
      for (const w of Object.keys(p.answers)) for (const c of p.clues) expect(isFormOf(w, c), `${p.id}: ${w}`).toBe(false);
    }
    for (const k of ["bridge2", "bridge3", "closest"]) expect(pack.some((p) => kindOf(p) === k)).toBe(true);
  }, 60_000);
  it("shows a hand-picked link as the best answer, never an odd vector pick", () => {
    const sss = pack.find((p) => p.id === "salt-sugar-sand")!;
    expect(sss.best).toBe("grains");
    expect(sss.answers.flour).toBeUndefined();
    expect(judge(sss, "crystals")).toMatchObject({ kind: "scored", points: 900 });
    const listed: { id: string; links?: string[] }[] = JSON.parse(readFileSync("data/chainle-puzzles.json", "utf8"));
    for (const p of listed) {
      const built = pack.find((x) => x.id === p.id)!;
      if (p.links?.length) expect(p.links, p.id).toContain(built.best);
    }
  });
  it("mixes rounds like the original", () => {
    expect(roundMix(6)).toEqual(["bridge2", "bridge2", "bridge2", "bridge2", "bridge3", "closest"]);
    expect(roundMix(10).filter((k) => k === "bridge3")).toHaveLength(2);
  });
});
