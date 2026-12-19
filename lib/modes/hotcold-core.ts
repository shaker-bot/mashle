// Pure Hot & Cold rules: judging a guess and scoring a round. No database access, so tests can use it directly.
import { AppError } from "../errors";
import { editDistance, singular } from "../text";
import { meta } from "./hotcold.meta";

export const MAX_GUESSES = 10;
export const NEAR_SIZE = 1000;
/** Points for guessing the word, before the speed and guess bonuses. */
export const HIT_POINTS = 1000;
export const SPEED_BONUS = 200;
/** Extra points for each guess left over when you hit (first-guess hit: 9 left = 90). */
export const SPARE_GUESS_BONUS = 10;
const ROUND_MS = meta.stages[0] * 1000;

/** A target as stored in data/packs/hotcold.json (see scripts/build_hotcold.py). */
export interface HotColdItem {
  target: string;
  category: string;
  /** The target's 1,000 nearest words, space-separated, closest first. */
  near: string;
  /** The 10 closest words to show in the reveal, as [word, rank]. */
  top: [string, number][];
  /** Other forms that count as guessing the target (plurals, verb forms). */
  hits: string[];
  /** Words built on the target (painter for paint): refused with a hint. */
  forms: string[];
}

/** A target ready for judging, with lookups built once per server instance. */
export interface Target {
  word: string;
  category: string;
  top: [string, number][];
  rank: Map<string, number>;
  hits: Set<string>;
  forms: Set<string>;
}

export function prepareTarget(item: HotColdItem): Target {
  return {
    word: item.target,
    category: item.category,
    top: item.top,
    rank: new Map(item.near.split(" ").map((w, i) => [w, i + 1])),
    hits: new Set(item.hits),
    forms: new Set(item.forms),
  };
}

/** Every word the game accepts as a guess, most common first. */
export interface Vocab {
  words: string[];
  has: Set<string>;
}

export function prepareVocab(words: string): Vocab {
  const list = words.split(" ");
  return { words: list, has: new Set(list) };
}

/** What a guess got. rank is 1 to 1,000, or null for "cold". */
export interface GuessResult {
  word: string;
  rank: number | null;
  hit: boolean;
  /** Guesses left after this one. */
  left: number;
}

/** Lowercase, accents off, letters only. Throws a friendly 400 for anything that isn't one word. */
export function cleanGuess(raw: string): string {
  const word = raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/['\u2019.]/g, "")
    .trim();
  if (!word) throw new AppError(400, "Type a word first.");
  if (/[\s-]/.test(word)) throw new AppError(400, "Just one word, please.");
  if (!/^[a-z]+$/.test(word)) throw new AppError(400, "Letters only, please.");
  return word;
}

/** The closest common word to a misspelling, for "Did you mean ...?" */
export function suggest(vocab: Vocab, word: string): string | null {
  if (word.length < 4) return null;
  const max = word.length >= 8 ? 2 : 1;
  for (const w of vocab.words) {
    if (w.length >= 4 && Math.abs(w.length - word.length) <= max && editDistance(word, w, max) <= max) return w;
  }
  return null;
}

/**
 * Judges one guess. `tried` holds the words this player already guessed this round (as judged).
 * Throws an AppError(400) for a guess that shouldn't use up a turn: not a word, a repeat, or a form of the target.
 */
export function judgeGuess(target: Target, vocab: Vocab, raw: string, tried: string[]): GuessResult {
  let word = cleanGuess(raw);
  const known = (w: string) => w === target.word || target.hits.has(w) || target.forms.has(w) || vocab.has.has(w);
  // A plural the word list doesn't have counts as its singular (puppies -> puppy).
  if (!known(word) && known(singular(word))) word = singular(word);
  if (tried.includes(word)) throw new AppError(400, `You've already tried \u201c${word}\u201d.`);
  const left = Math.max(0, MAX_GUESSES - tried.length - 1);
  if (word === target.word || target.hits.has(word)) return { word, rank: 0, hit: true, left };
  if (target.forms.has(word))
    throw new AppError(400, `So close! \u201c${word}\u201d is built on the secret word. Try a simpler form.`);
  if (!vocab.has.has(word)) {
    const s = suggest(vocab, word);
    throw new AppError(400, `\u201c${word}\u201d isn't in our word list.${s ? ` Did you mean \u201c${s}\u201d?` : " Check the spelling?"}`);
  }
  return { word, rank: target.rank.get(word) ?? null, hit: false, left };
}

/** Points for your closest guess when you didn't find the word: rank 1 = 700, 10 = 500, 100 = 250, 1,000 = 50. */
export function rankPoints(rank: number | null): number {
  if (rank === null || rank < 1 || rank > NEAR_SIZE) return 0;
  const x = Math.log10(rank);
  // The cubic through (0, 700), (1, 500), (2, 250), (3, 50): smooth and always falling on 1..1000.
  return Math.round(700 - (425 / 3) * x - 75 * x * x + (50 / 3) * x * x * x);
}

/** Points for guessing the word after `ms` milliseconds, on guess number `n` (1 to 10). */
export function hitPoints(ms: number, n: number): number {
  const speed = Math.round(SPEED_BONUS * Math.min(1, Math.max(0, 1 - ms / ROUND_MS)));
  return HIT_POINTS + speed + Math.max(0, MAX_GUESSES - n) * SPARE_GUESS_BONUS;
}

export interface GuessMove {
  raw: string;
  result: Record<string, unknown>;
  ms: number;
}

export interface RoundScore {
  points: number;
  hit: boolean;
  /** The target if hit, else the closest guess (or null with no guesses). */
  best: string | null;
  /** 0 for a hit, 1 to 1,000, or null for cold / no guesses. */
  rank: number | null;
  guesses: number;
}

/** Scores one player's round from their stored guesses, re-ranked against the target. */
export function scoreGuesses(target: Target, moves: GuessMove[]): RoundScore {
  let best: { word: string; rank: number | null } | null = null;
  for (let i = 0; i < moves.length; i++) {
    const word = String(moves[i].result.word ?? moves[i].raw);
    if (word === target.word || target.hits.has(word)) {
      return { points: hitPoints(moves[i].ms, i + 1), hit: true, best: target.word, rank: 0, guesses: i + 1 };
    }
    const rank = target.rank.get(word) ?? null;
    if (!best || (rank !== null && (best.rank === null || rank < best.rank))) best = { word, rank };
  }
  return { points: rankPoints(best?.rank ?? null), hit: false, best: best?.word ?? null, rank: best?.rank ?? null, guesses: moves.length };
}
