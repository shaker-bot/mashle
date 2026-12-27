import { and, eq, sql } from "drizzle-orm";
import { packItems } from "../schema";
import { judge, KIND_LABELS, kindOf, roundMix, topAnswers, type ChainlePuzzle } from "./chainle";
import type { Mode } from "../game";
import { krillionKey, rareExamples, TIERS, type KrillionClue } from "./krillion";
import { scoreRoundFromCache } from "./krillion-judge";
import { engine as fakedef } from "./fakedef";
import { engine as herd } from "./herd";
import { engine as hotcold } from "./hotcold";
import { engine as ladder } from "./ladder";
import { packItem, packPool, pickMix, type ModeEngine } from "./shared";

export type { ModeEngine, Move, MoveContext, MoveOutcome, PoolItem, Scored, Submission, ViewContext } from "./shared";

const krillionClue = (id: string) => packItem<KrillionClue>("krillion", id);
const chainlePuzzle = (id: string) => packItem<ChainlePuzzle>("chainle", id);

const krillion: ModeEngine = {
  pool: packPool("krillion"),
  prompt: async (id) => ({ clue: (await krillionClue(id)).clue }),
  score: async (id, subs) =>
    (await scoreRoundFromCache(await krillionClue(id), subs)).map((r) => ({
      playerId: r.playerId,
      points: r.points,
      detail: r.match
        ? { answer: r.match.answer, tier: r.match.tier, tierName: TIERS[r.match.tier - 1].name, tierPoints: r.match.points }
        : { invalid: r.raw !== null },
    })),
  revealExtra: async (id, scored) => {
    const given = new Set(scored.map((s) => s.detail.answer).filter((a): a is string => typeof a === "string").map(krillionKey));
    return { rare: rareExamples(await krillionClue(id), given) };
  },
};

const chainle: ModeEngine = {
  pool: async (conn) => {
    const rows = await conn.select({ id: packItems.id, clues: sql<string[]>`${packItems.data}->'clues'` }).from(packItems)
      .where(and(eq(packItems.mode, "chainle"), eq(packItems.active, true)));
    return rows.map((r) => ({ id: r.id, group: kindOf(r) }));
  },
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
