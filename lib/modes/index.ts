import { judge, KIND_LABELS, kindOf, roundMix, topAnswers, type ChainleKind, type ChainlePuzzle } from "./chainle";
import { db } from "../db";
import { AppError } from "../errors";
import type { Mode } from "../game";
import { answerKey } from "../text";
import { rareExamples, scoreRound, TIERS, type KrillionClue } from "./krillion";
import { engine as fakedef } from "./fakedef";
import { engine as herd } from "./herd";
import { engine as hotcold } from "./hotcold";
import { engine as ladder } from "./ladder";
import { cached, NO_CLUES, shuffledSample, type ModeEngine } from "./shared";

export type { ModeEngine, Move, MoveContext, MoveOutcome, Scored, Submission, ViewContext } from "./shared";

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

export const ENGINES: Partial<Record<Mode, ModeEngine>> = { krillion, chainle, hotcold, herd, ladder, fakedef };

export function engineFor(mode: Mode): ModeEngine | null {
  return ENGINES[mode] ?? null;
}
