// Ladder Race rules that need no database: checking a step, replaying a ladder, distances and scoring.
import { AppError } from "../errors";
import type { Move } from "./shared";

export interface LadderPuzzle {
  id: string;
  start: string;
  end: string;
  /** Fewest steps from start to end (every word after the start counts as a step, the end word included). */
  par: number;
  /** One shortest ladder, start and end included. */
  path: string[];
  ways?: number;
  /** 1 easy, 2 medium, 3 hard. */
  level?: number;
}

/** Moves with these inputs are commands, not words. */
export const UNDO = "<undo>";
export const STOP = "<stop>";
/** Longest ladder a player may build (steps after the start word). */
export const MAX_STEPS = 25;

export const FINISH_POINTS = 1000;
export const EXTRA_STEP_COST = 100;
export const FINISH_FLOOR = 400;
export const SPEED_BONUS = 200;
export const PARTIAL_MAX = 300;

/** Lowercase letters only: " Cold! " -> "cold". */
export function cleanWord(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z]/g, "");
}

/** How many positions differ (words of the same length). */
export function lettersApart(a: string, b: string): number {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++;
  return n;
}

/** The player's ladder after the steps they kept: every word after the start, oldest first. Undo pops one. */
export function replay(moves: Pick<Move, "raw" | "stage">[] | undefined): string[] {
  const out: string[] = [];
  for (const m of moves ?? []) {
    if (m.stage !== 0) continue;
    if (m.raw === UNDO) out.pop();
    else if (m.raw !== STOP) out.push(cleanWord(m.raw));
  }
  return out;
}

/**
 * Checks one step and returns the clean word, or throws an AppError(400) with a short, friendly reason.
 * `steps` is the ladder so far (words after the start).
 */
export function checkStep(p: LadderPuzzle, steps: string[], raw: string, isWord: (w: string) => boolean): string {
  const word = cleanWord(raw);
  const prev = steps.length ? steps[steps.length - 1] : p.start;
  const n = p.start.length;
  if (!word) throw new AppError(400, "Type a word first.");
  if (word.length !== n) throw new AppError(400, `Use ${n} letters: same length as ${p.start.toUpperCase()}.`);
  if (word === prev) throw new AppError(400, `You're already on ${word.toUpperCase()}. Change one letter.`);
  const apart = lettersApart(word, prev);
  if (apart > 1)
    throw new AppError(400, `${word.toUpperCase()} changes ${apart} letters of ${prev.toUpperCase()}. Change just one.`);
  if (word === p.start || steps.includes(word)) throw new AppError(400, `You've already used ${word.toUpperCase()}.`);
  if (!isWord(word)) throw new AppError(400, `${word.toUpperCase()} isn't in our word list.`);
  if (steps.length >= MAX_STEPS) throw new AppError(400, "That's a long ladder. Undo a few steps and try another way.");
  return word;
}

/** Steps from every reachable word to `target`, moving one letter at a time through `words`. */
export function distancesTo(target: string, words: Iterable<string>): Map<string, number> {
  const buckets = new Map<string, string[]>();
  const n = target.length;
  for (const w of words) {
    if (w.length !== n) continue;
    for (let i = 0; i < n; i++) {
      const k = w.slice(0, i) + "_" + w.slice(i + 1);
      const b = buckets.get(k);
      if (b) b.push(w);
      else buckets.set(k, [w]);
    }
  }
  const dist = new Map<string, number>([[target, 0]]);
  const queue = [target];
  for (let qi = 0; qi < queue.length; qi++) {
    const w = queue[qi];
    const d = dist.get(w)!;
    for (let i = 0; i < n; i++) {
      for (const v of buckets.get(w.slice(0, i) + "_" + w.slice(i + 1)) ?? []) {
        if (!dist.has(v)) {
          dist.set(v, d + 1);
          queue.push(v);
        }
      }
    }
  }
  return dist;
}

export interface LadderScore {
  points: number;
  finished: boolean;
  /** Steps taken (finished) or kept (not finished). */
  steps: number;
  /** Fewest steps left from the closest word reached, when not finished. */
  away: number | null;
  base: number;
  speed: number;
}

/**
 * Finished: 1,000 minus 100 for each step over par (never below 400), plus up to 200 for speed.
 * Not finished: up to 300 for how close the nearest word you reached is to the end word, in steps.
 */
export function scoreLadder(
  p: LadderPuzzle,
  steps: string[],
  msTaken: number | null | undefined,
  roundMs: number,
  distToEnd: (w: string) => number | undefined,
): LadderScore {
  const finished = steps.length > 0 && steps[steps.length - 1] === p.end;
  if (finished) {
    const base = Math.max(FINISH_FLOOR, FINISH_POINTS - EXTRA_STEP_COST * Math.max(0, steps.length - p.par));
    const left = msTaken == null ? 0 : Math.max(0, 1 - msTaken / roundMs);
    const speed = Math.round(SPEED_BONUS * Math.min(1, left));
    return { points: base + speed, finished, steps: steps.length, away: 0, base, speed };
  }
  let away = p.par;
  for (const w of steps) {
    const d = distToEnd(w);
    if (d !== undefined && d < away) away = d;
  }
  const base = steps.length ? Math.round((PARTIAL_MAX * (p.par - away)) / p.par) : 0;
  return { points: base, finished, steps: steps.length, away: steps.length ? away : null, base, speed: 0 };
}

/** Picks a game's rounds: easier ladders first, a few hard ones at the end. */
export function planLevels(n: number): number[] {
  const hard = Math.max(1, Math.round(n * 0.25));
  const easy = Math.max(1, Math.round(n * 0.3));
  const medium = Math.max(0, n - hard - easy);
  return [...Array(easy).fill(1), ...Array(medium).fill(2), ...Array(hard).fill(3)];
}
