import { answerKey, editDistance, typoAllowance } from "../text";

/**
 * A clue and its accepted answers, grouped by rarity tier 1 (common) to 5 (one in a krillion).
 * An entry can list alternate spellings separated by "|": "tv|television".
 */
export interface KrillionClue {
  id: string;
  clue: string;
  answers: Partial<Record<"1" | "2" | "3" | "4" | "5", string[]>>;
}

export const TIERS = [
  { tier: 1, name: "Common", points: 10 },
  { tier: 2, name: "Familiar", points: 30 },
  { tier: 3, name: "Rare", points: 60 },
  { tier: 4, name: "Deep cut", points: 85 },
  { tier: 5, name: "One in a krillion", points: 100 },
] as const;

export const ROOM_BONUS = 15;

export interface Match {
  answer: string; // the canonical spelling (first entry before "|")
  key: string;
  tier: number;
  points: number;
}

interface IndexEntry {
  key: string;
  answer: string;
  tier: number;
}

const indexCache = new WeakMap<KrillionClue, IndexEntry[]>();

function index(clue: KrillionClue): IndexEntry[] {
  let idx = indexCache.get(clue);
  if (!idx) {
    idx = [];
    for (const [tierStr, list] of Object.entries(clue.answers)) {
      for (const entry of list ?? []) {
        const spellings = entry.split("|").map((s) => s.trim()).filter(Boolean);
        const answer = spellings[0];
        for (const s of spellings) idx.push({ key: answerKey(s), answer, tier: Number(tierStr) });
      }
    }
    indexCache.set(clue, idx);
  }
  return idx;
}

function toMatch(e: IndexEntry): Match {
  const t = TIERS[e.tier - 1];
  return { answer: e.answer, key: answerKey(e.answer), tier: e.tier, points: t.points };
}

/** Finds the accepted answer a guess means, allowing for plurals and small typos. Returns null if none. */
export function matchAnswer(clue: KrillionClue, raw: string): Match | null {
  const key = answerKey(raw);
  if (!key) return null;
  const idx = index(clue);
  const exact = idx.find((e) => e.key === key);
  if (exact) return toMatch(exact);
  const allowance = typoAllowance(key.length);
  if (allowance === 0) return null;
  let best: IndexEntry | null = null;
  let bestDist = allowance + 1;
  for (const e of idx) {
    if (typoAllowance(e.key.length) === 0) continue; // never fuzz onto very short answers
    const d = editDistance(key, e.key, allowance);
    if (d < bestDist) {
      best = e;
      bestDist = d;
    }
  }
  return best ? toMatch(best) : null;
}

export interface KrillionResult {
  playerId: string;
  raw: string | null;
  match: Match | null;
  bonus: number;
  points: number;
}

/** Scores one round: tier points for a valid answer, plus a bonus when nobody else in the room gave it. */
export function scoreRound(clue: KrillionClue, submissions: { playerId: string; raw: string | null }[]): KrillionResult[] {
  const matched = submissions.map((s) => ({ ...s, match: s.raw ? matchAnswer(clue, s.raw) : null }));
  const counts = new Map<string, number>();
  for (const m of matched) if (m.match) counts.set(m.match.key, (counts.get(m.match.key) ?? 0) + 1);
  const validCount = matched.filter((m) => m.match).length;
  return matched.map((m) => {
    // The bonus needs at least one other valid answer to be unique against.
    const bonus = m.match && validCount > 1 && counts.get(m.match.key) === 1 ? ROOM_BONUS : 0;
    return { playerId: m.playerId, raw: m.raw, match: m.match, bonus, points: m.match ? m.match.points + bonus : 0 };
  });
}

/** A few of the rarest answers, to show after the round what else would have counted. */
export function rareExamples(clue: KrillionClue, exclude: Set<string>, n = 3): { answer: string; tier: number }[] {
  const out: { answer: string; tier: number }[] = [];
  for (const tier of ["5", "4", "3"] as const) {
    for (const entry of clue.answers[tier] ?? []) {
      const answer = entry.split("|")[0];
      if (exclude.has(answerKey(answer))) continue;
      out.push({ answer, tier: Number(tier) });
      if (out.length >= n) return out;
    }
  }
  return out;
}
