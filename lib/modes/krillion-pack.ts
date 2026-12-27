import type { KrillionAnswer, KrillionClue, KrillionTier } from "./krillion";

const TIERS = new Set(["1", "2", "3", "4", "5", "6"]);

function parseEntry(raw: string): KrillionAnswer | null {
  const noteMatch = /^(.*?)\s*\{([a-z0-9-]+)\}\s*$/i.exec(raw);
  const body = (noteMatch ? noteMatch[1] : raw).trim();
  const note = noteMatch?.[2];
  const spellings = body.split("|").map((s) => s.trim()).filter(Boolean);
  if (!spellings.length) return null;
  const entry: KrillionAnswer = { spelling: spellings[0], aliases: spellings.slice(1) };
  if (note) entry.note = note;
  return entry;
}

/**
 * Parses the plain-text Krillion pack (data/krillion.txt):
 *
 *   ## A fruit that is red
 *   1: apple, strawberry, cherry
 *   3: raspberry, pomegranate | pomegranite
 *   6: salmonberry {krillion}
 *
 * "##" starts a clue. "closed" marks a closed-world clue. "deny:" lists rejected spellings.
 * "1:" to "6:" list answers from Plankton to One in a Krillion. "a | b" are aliases.
 * "{too-clever}" or "{krillion}" is an optional note. Lines starting with "#" are comments.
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
    if (!current) throw new Error(`krillion.txt line ${i + 1}: expected "## clue" or "1: answers"`);
    if (t === "closed") {
      current.closed = true;
      return;
    }
    const deny = /^deny\s*:\s*(.*)$/i.exec(t);
    if (deny) {
      const items = deny[1].split(",").map((s) => s.trim()).filter(Boolean);
      current.deny = [...(current.deny ?? []), ...items];
      return;
    }
    const m = /^([1-6])\s*:\s*(.*)$/.exec(t);
    if (!m || !TIERS.has(m[1])) throw new Error(`krillion.txt line ${i + 1}: expected "## clue" or "1: answers"`);
    const tier = m[1] as KrillionTier;
    const entries = m[2].split(",").map(parseEntry).filter((e): e is KrillionAnswer => !!e);
    current.answers[tier] = [...(current.answers[tier] ?? []), ...entries];
  });
  return clues;
}
