import type { KrillionClue } from "./krillion";

/**
 * Parses the plain-text Krillion pack (data/krillion.txt):
 *
 *   ## A fruit that is red
 *   1: apple, strawberry, cherry
 *   2: raspberry, pomegranate | pomegranite
 *
 * "##" starts a clue, "1:" to "5:" list answers from common to rarest, "a | b" are alternate spellings,
 * and lines starting with "#" (one hash) are comments.
 */
export function parseKrillionPack(text: string): KrillionClue[] {
  const clues: KrillionClue[] = [];
  let current: KrillionClue | null = null;
  text.split(/\r?\n/).forEach((line, i) => {
    const t = line.trim();
    if (!t || (t.startsWith("#") && !t.startsWith("##"))) return;
    if (t.startsWith("##")) {
      const clue = t.slice(2).trim();
      const id = clue.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      current = { id, clue, answers: {} };
      clues.push(current);
      return;
    }
    const m = /^([1-5])\s*:\s*(.*)$/.exec(t);
    if (!m || !current) throw new Error(`krillion.txt line ${i + 1}: expected "## clue" or "1: answers"`);
    const tier = m[1] as "1" | "2" | "3" | "4" | "5";
    const entries = m[2]
      .split(",")
      .map((e) => e.split("|").map((s) => s.trim()).filter(Boolean).join("|"))
      .filter(Boolean);
    current.answers[tier] = [...(current.answers[tier] ?? []), ...entries];
  });
  return clues;
}
