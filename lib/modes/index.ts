import { judge, KIND_LABELS, kindOf, roundMix, topAnswers, type ChainlePuzzle } from "./chainle";
import { db } from "../db";
import type { Mode } from "../game";
import { answerKey } from "../text";
import { rareExamples, scoreRound, TIERS, type KrillionClue } from "./krillion";
import { engine as fakedef } from "./fakedef";
import { engine as herd } from "./herd";
import { engine as hotcold } from "./hotcold";
import { engine as ladder } from "./ladder";
import { cached, pickMix, type ModeEngine, type PoolItem } from "./shared";

export type { ModeEngine, Move, MoveContext, MoveOutcome, PoolItem, Scored, Submission, ViewContext } from "./shared";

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
  pool: async (sql) => sql<PoolItem[]>`select id from krillion_clues where active`,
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
  pool: async (sql) => sql<PoolItem[]>`select id, kind as "group" from chainle_puzzles where active`,
  plan: (items, n) => pickMix(items, roundMix(n)),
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

export const ENGINES: Partial<Record<Mode, ModeEngine>> = { krillion, chainle, hotcold, herd, ladder, fakedef };

export function engineFor(mode: Mode): ModeEngine | null {
  return ENGINES[mode] ?? null;
}
