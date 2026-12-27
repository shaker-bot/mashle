import { editDistance, normalize, typoAllowance } from "../text";

export type KrillionTier = "1" | "2" | "3" | "4" | "5" | "6";

/** One accepted answer: a canonical spelling, first-class aliases, and an optional review note. */
export interface KrillionAnswer {
  spelling: string;
  aliases: string[];
  note?: string;
}

/**
 * A clue and its accepted answers, grouped by official rarity tier 1 (Plankton) to 6 (One in a Krillion).
 * Older pack rows may still store "spelling|alias" strings; the matcher accepts both shapes.
 */
export interface KrillionClue {
  id: string;
  clue: string;
  closed?: boolean;
  deny?: string[];
  answers: Partial<Record<KrillionTier, Array<KrillionAnswer | string>>>;
}

export const TIERS = [
  { tier: 1, name: "Plankton", points: 10, depth: 100 },
  { tier: 2, name: "Too Clever", points: 15, depth: 150 },
  { tier: 3, name: "Schooler", points: 30, depth: 300 },
  { tier: 4, name: "Rare", points: 60, depth: 600 },
  { tier: 5, name: "Deep Cut", points: 85, depth: 850 },
  { tier: 6, name: "One in a Krillion", points: 100, depth: 1000 },
] as const;

export interface Match {
  answer: string;
  key: string;
  tier: number;
  points: number;
}

/** An unmatched guess a later change can send to a judge. Closed clues never qualify. */
export interface UnmatchedGuess {
  clueId: string;
  raw: string;
  key: string;
}

interface IndexEntry {
  key: string;
  tokens: number;
  answer: string;
  tier: number;
}

const indexCache = new WeakMap<KrillionClue, IndexEntry[]>();
const denyCache = new WeakMap<KrillionClue, Set<string>>();

/** Compact key used to compare two Krillion spellings. */
export function krillionKey(raw: string): string {
  return normalize(raw).replace(/ /g, "");
}

function tokenCount(raw: string): number {
  const n = normalize(raw);
  return n ? n.split(" ").length : 0;
}

/** Plural and singular forms a player might type, including cookie/cookies and cherry/cherries. */
function wordForms(word: string): string[] {
  const forms = new Set<string>([word]);
  if (word.length <= 3) return [...forms];
  if (word.endsWith("ies") && word.length > 4) {
    forms.add(word.slice(0, -1));
    forms.add(word.slice(0, -3) + "y");
  } else if (word.endsWith("s") && !word.endsWith("ss") && !word.endsWith("us") && !word.endsWith("is")) {
    forms.add(word.slice(0, -1));
  }
  if (word.endsWith("ie")) forms.add(word + "s");
  else if (word.endsWith("y") && word.length > 3 && !/[aeiou]y$/.test(word)) forms.add(word.slice(0, -1) + "ies");
  else if (!word.endsWith("s")) forms.add(word + "s");
  return [...forms];
}

function phraseKeys(raw: string): string[] {
  const words = normalize(raw).split(" ").filter(Boolean);
  if (!words.length) return [];
  const last = wordForms(words[words.length - 1]);
  return [...new Set(last.map((w) => [...words.slice(0, -1), w].join("")))];
}

function asAnswer(entry: KrillionAnswer | string): KrillionAnswer {
  if (typeof entry !== "string") return { spelling: entry.spelling, aliases: entry.aliases ?? [], note: entry.note };
  const spellings = entry.split("|").map((s) => s.trim()).filter(Boolean);
  return { spelling: spellings[0] ?? "", aliases: spellings.slice(1) };
}

function spellingsOf(entry: KrillionAnswer | string): string[] {
  const a = asAnswer(entry);
  return [a.spelling, ...a.aliases].filter(Boolean);
}

function index(clue: KrillionClue): IndexEntry[] {
  let idx = indexCache.get(clue);
  if (!idx) {
    idx = [];
    for (const [tierStr, list] of Object.entries(clue.answers)) {
      for (const entry of list ?? []) {
        const answer = asAnswer(entry).spelling;
        if (!answer) continue;
        for (const spelling of spellingsOf(entry)) {
          const tokens = tokenCount(spelling);
          for (const key of phraseKeys(spelling)) idx.push({ key, tokens, answer, tier: Number(tierStr) });
        }
      }
    }
    indexCache.set(clue, idx);
  }
  return idx;
}

function denied(clue: KrillionClue): Set<string> {
  let set = denyCache.get(clue);
  if (!set) {
    set = new Set((clue.deny ?? []).flatMap(phraseKeys));
    denyCache.set(clue, set);
  }
  return set;
}

function toMatch(e: IndexEntry): Match {
  const t = TIERS[e.tier - 1];
  return { answer: e.answer, key: krillionKey(e.answer), tier: e.tier, points: t.points };
}

function isTranspose(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const diffs: number[] = [];
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diffs.push(i);
  return diffs.length === 2 && diffs[1] === diffs[0] + 1 && a[diffs[0]] === b[diffs[1]] && a[diffs[1]] === b[diffs[0]];
}

/** True when a near miss looks like a typo rather than a different nearby word. */
function safeTypo(guess: string, listed: string, dist: number): boolean {
  if (dist <= 0) return true;
  if (guess.length === listed.length) {
    if (isTranspose(guess, listed)) return true;
    return dist === 1 && Math.min(guess.length, listed.length) >= 8;
  }
  return dist <= typoAllowance(Math.max(guess.length, listed.length));
}

/** Finds the accepted answer a guess means, allowing for plurals and safe typos. Returns null if none. */
export function matchAnswer(clue: KrillionClue, raw: string): Match | null {
  const keys = phraseKeys(raw);
  if (!keys.length) return null;
  if (keys.some((k) => denied(clue).has(k))) return null;
  const idx = index(clue);
  for (const key of keys) {
    const exact = idx.find((e) => e.key === key);
    if (exact) return toMatch(exact);
  }
  const guessKey = keys[0];
  const allowance = typoAllowance(guessKey.length);
  if (allowance === 0) return null;
  const guessTokens = tokenCount(raw);
  const hits = new Map<string, { entry: IndexEntry; dist: number }>();
  for (const e of idx) {
    if (e.tokens !== guessTokens) continue;
    if (typoAllowance(e.key.length) === 0) continue;
    const d = editDistance(guessKey, e.key, allowance);
    if (d > allowance || !safeTypo(guessKey, e.key, d)) continue;
    const prev = hits.get(e.answer);
    if (!prev || d < prev.dist) hits.set(e.answer, { entry: e, dist: d });
  }
  if (hits.size !== 1) return null;
  const only = [...hits.values()][0];
  return toMatch(only.entry);
}

/**
 * Seam for a later unmatched-answer judge. Returns the guess when local matching missed,
 * the text is non-empty, and the clue is open. Does not call a model.
 */
export function unmatchedOpenGuess(clue: KrillionClue, raw: string): UnmatchedGuess | null {
  const trimmed = raw.trim();
  if (!trimmed || clue.closed) return null;
  if (matchAnswer(clue, trimmed)) return null;
  const key = krillionKey(trimmed);
  if (!key) return null;
  return { clueId: clue.id, raw: trimmed, key };
}

export interface KrillionResult {
  playerId: string;
  raw: string | null;
  match: Match | null;
  bonus: number;
  points: number;
}

/** Scores one round from the stored sheet. Unmatched answers score 0; a later judge can fill those in. */
export function scoreRound(clue: KrillionClue, submissions: { playerId: string; raw: string | null }[]): KrillionResult[] {
  return submissions.map((s) => {
    const match = s.raw ? matchAnswer(clue, s.raw) : null;
    return { playerId: s.playerId, raw: s.raw, match, bonus: 0, points: match ? match.points : 0 };
  });
}

/** A few of the rarest answers, to show after the round what else would have counted. */
export function rareExamples(clue: KrillionClue, exclude: Set<string>, n = 3): { answer: string; tier: number }[] {
  const out: { answer: string; tier: number }[] = [];
  for (const tier of ["6", "5", "4"] as const) {
    for (const entry of clue.answers[tier] ?? []) {
      const answer = asAnswer(entry).spelling;
      if (!answer || exclude.has(krillionKey(answer))) continue;
      out.push({ answer, tier: Number(tier) });
      if (out.length >= n) return out;
    }
  }
  return out;
}
