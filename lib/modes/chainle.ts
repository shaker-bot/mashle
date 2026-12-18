import { editDistance } from "../text";

/** A puzzle with its precomputed scores (see scripts/build_chainle.py). */
export interface ChainlePuzzle {
  id: string;
  clues: string[];
  best: string;
  answers: Record<string, number>;
}

export type ChainleKind = "bridge2" | "bridge3" | "closest";

export function kindOf(p: { clues: string[] }): ChainleKind {
  return p.clues.length === 1 ? "closest" : p.clues.length === 2 ? "bridge2" : "bridge3";
}

export const KIND_LABELS: Record<ChainleKind, string> = {
  bridge2: "Find one word that links both",
  bridge3: "Find one word that links all three",
  closest: "Find the closest connection to",
};

function stem(w: string): string {
  for (const suf of ["ings", "ing", "ies", "es", "s", "ed", "er", "ers", "y"])
    if (w.length - suf.length >= 3 && w.endsWith(suf)) return w.slice(0, -suf.length);
  return w;
}

/** Same rule the build script uses to leave clue words and their forms out of the answers. */
export function isFormOf(w: string, clue: string): boolean {
  if (w === clue || stem(w) === stem(clue)) return true;
  const [a, b] = w.length <= clue.length ? [w, clue] : [clue, w];
  return a.length >= 4 && b.startsWith(a);
}

export type ChainleVerdict =
  | { kind: "scored"; word: string; points: number }
  | { kind: "clue"; word: string }
  | { kind: "far"; word: string }
  | { kind: "invalid" };

export function judge(p: ChainlePuzzle, raw: string | null): ChainleVerdict {
  const word = (raw ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s-]/g, "")
    .trim();
  if (!word || /[\s-]/.test(word)) return { kind: "invalid" };
  const clues = p.clues.map((c) => c.toLowerCase());
  if (clues.some((c) => isFormOf(word, c))) return { kind: "clue", word };

  const direct = p.answers[word];
  if (direct !== undefined) return { kind: "scored", word, points: direct };

  // Plurals and close misspellings take the best score among their near neighbours.
  const variants = [word + "s", word + "es", word.replace(/ies$/, "y"), word.replace(/e?s$/, "")];
  let best: { word: string; points: number } | null = null;
  for (const v of variants) {
    const pts = p.answers[v];
    if (pts !== undefined && (!best || pts > best.points)) best = { word: v, points: pts };
  }
  if (!best && word.length >= 6) {
    for (const [w, pts] of Object.entries(p.answers)) {
      if (w.length >= 6 && editDistance(word, w, 1) <= 1 && (!best || pts > best.points)) best = { word: w, points: pts };
    }
  }
  return best ? { kind: "scored", word: best.word, points: best.points } : { kind: "far", word };
}

export function topAnswers(p: ChainlePuzzle, n = 5): { word: string; points: number }[] {
  return Object.entries(p.answers)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([word, points]) => ({ word, points }));
}

/** Round mix like the original's daily set: mostly two-word bridges, some three-word, one closest connection last. */
export function roundMix(n: number): ChainleKind[] {
  const closest = 1;
  const bridge3 = Math.max(1, Math.round(n / 5));
  const bridge2 = n - closest - bridge3;
  return [...Array(bridge2).fill("bridge2"), ...Array(bridge3).fill("bridge3"), "closest"];
}
