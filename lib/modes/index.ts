import { randomInt } from "node:crypto";
import { judge, KIND_LABELS, kindOf, roundMix, topAnswers, type ChainleKind, type ChainlePuzzle } from "./chainle";
import { db } from "../db";
import { AppError } from "../errors";
import type { Mode } from "../game";
import { answerKey } from "../text";
import { rareExamples, scoreRound, TIERS, type KrillionClue } from "./krillion";

export interface Submission {
  playerId: string;
  raw: string | null;
}

export interface Scored {
  playerId: string;
  points: number;
  detail: Record<string, unknown>;
}

/** What the server needs from each game mode. Prompts and reveals go to the browser as-is. */
export interface ModeEngine {
  pick(n: number): Promise<string[]>;
  prompt(itemId: string): Promise<Record<string, unknown>>;
  score(itemId: string, subs: Submission[]): Promise<Scored[]>;
  revealExtra(itemId: string, scored: Scored[]): Promise<Record<string, unknown>>;
}

function shuffledSample<T>(items: T[], n: number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  const out: T[] = [];
  while (out.length < n && a.length) out.push(a[out.length % a.length]);
  return out;
}

/** Clues and puzzles live in the database (see lib/packs.ts); each server instance caches the ones it has used. */
const CACHE_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; item: Promise<unknown> }>();

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.item as Promise<T>;
  const item = load().catch((e) => {
    cache.delete(key);
    throw e;
  });
  cache.set(key, { at: Date.now(), item });
  return item;
}

const NO_CLUES = "No clues are loaded yet. Run npm run db:seed against this database.";

async function activeIds(table: "krillion_clues" | "chainle_puzzles"): Promise<{ id: string; kind?: ChainleKind }[]> {
  const rows =
    table === "krillion_clues"
      ? await db()<{ id: string }[]>`select id from krillion_clues where active`
      : await db()<{ id: string; kind: ChainleKind }[]>`select id, kind from chainle_puzzles where active`;
  if (rows.length === 0) throw new AppError(503, NO_CLUES);
  return rows;
}

// Inactive rows are still served: a game in progress may have picked one before it was retired.
function krillionClue(id: string): Promise<KrillionClue> {
  return cached(`k:${id}`, async () => {
    const [c] = await db()<KrillionClue[]>`select id, clue, answers from krillion_clues where id = ${id}`;
    if (!c) throw new Error(`Unknown Krillion clue ${id}`);
    return c;
  });
}

function chainlePuzzle(id: string): Promise<ChainlePuzzle> {
  return cached(`c:${id}`, async () => {
    const [p] = await db()<ChainlePuzzle[]>`select id, clues, best, answers from chainle_puzzles where id = ${id}`;
    if (!p) throw new Error(`Unknown Chainle puzzle ${id}`);
    return p;
  });
}

const krillion: ModeEngine = {
  pick: async (n) => shuffledSample((await activeIds("krillion_clues")).map((r) => r.id), n),
  prompt: async (id) => ({ clue: (await krillionClue(id)).clue }),
  score: async (id, subs) =>
    scoreRound(await krillionClue(id), subs).map((r) => ({
      playerId: r.playerId,
      points: r.points,
      detail: r.match
        ? { answer: r.match.answer, tier: r.match.tier, tierName: TIERS[r.match.tier - 1].name, tierPoints: r.match.points, bonus: r.bonus }
        : { invalid: r.raw !== null },
    })),
  revealExtra: async (id, scored) => {
    const given = new Set(scored.map((s) => s.detail.answer).filter((a): a is string => typeof a === "string").map(answerKey));
    return { rare: rareExamples(await krillionClue(id), given) };
  },
};

const chainle: ModeEngine = {
  pick: async (n) => {
    const byKind = new Map<ChainleKind, string[]>();
    for (const r of await activeIds("chainle_puzzles")) byKind.set(r.kind!, [...(byKind.get(r.kind!) ?? []), r.id]);
    const mix = roundMix(n);
    const out: string[] = [];
    for (const kind of ["bridge2", "bridge3", "closest"] as const) {
      const want = mix.filter((k) => k === kind).length;
      out.push(...shuffledSample(byKind.get(kind) ?? [], want));
    }
    return out;
  },
  prompt: async (id) => {
    const p = await chainlePuzzle(id);
    return { clues: p.clues, kind: kindOf(p), label: KIND_LABELS[kindOf(p)] };
  },
  score: async (id, subs) => {
    const p = await chainlePuzzle(id);
    return subs.map((s) => {
      const v = judge(p, s.raw);
      const points = v.kind === "scored" ? v.points : 0;
      const detail: Record<string, unknown> = { verdict: s.raw === null ? "none" : v.kind };
      if ("word" in v) detail.word = v.word;
      return { playerId: s.playerId, points, detail };
    });
  },
  revealExtra: async (id) => {
    const p = await chainlePuzzle(id);
    return { best: p.best, top: topAnswers(p) };
  },
};

export const ENGINES: Partial<Record<Mode, ModeEngine>> = { krillion, chainle };

export function engineFor(mode: Mode): ModeEngine | null {
  return ENGINES[mode] ?? null;
}
