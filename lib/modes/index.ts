import { randomInt } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { judge, KIND_LABELS, kindOf, roundMix, topAnswers, type ChainleKind, type ChainlePuzzle } from "./chainle";
import type { Mode } from "../game";
import { answerKey } from "../text";
import { parseKrillionPack } from "./krillion-pack";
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
  pick(n: number): string[];
  prompt(itemId: string): Record<string, unknown>;
  score(itemId: string, subs: Submission[]): Scored[];
  revealExtra(itemId: string, scored: Scored[]): Record<string, unknown>;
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

// Packs are read from disk rather than imported, so TypeScript doesn't type-check megabytes of JSON.
function loadPack<T>(file: string): T[] {
  return JSON.parse(readFileSync(path.join(process.cwd(), "data", file), "utf8")) as T[];
}

const krillionClues = new Map(
  parseKrillionPack(readFileSync(path.join(process.cwd(), "data", "krillion.txt"), "utf8")).map((c) => [c.id, c]),
);

function krillionClue(id: string): KrillionClue {
  const c = krillionClues.get(id);
  if (!c) throw new Error(`Unknown Krillion clue ${id}`);
  return c;
}

const krillion: ModeEngine = {
  pick: (n) => shuffledSample([...krillionClues.keys()], n),
  prompt: (id) => ({ clue: krillionClue(id).clue }),
  score: (id, subs) =>
    scoreRound(krillionClue(id), subs).map((r) => ({
      playerId: r.playerId,
      points: r.points,
      detail: r.match
        ? { answer: r.match.answer, tier: r.match.tier, tierName: TIERS[r.match.tier - 1].name, tierPoints: r.match.points, bonus: r.bonus }
        : { invalid: r.raw !== null },
    })),
  revealExtra: (id, scored) => {
    const given = new Set(scored.map((s) => s.detail.answer).filter((a): a is string => typeof a === "string").map(answerKey));
    return { rare: rareExamples(krillionClue(id), given) };
  },
};

const chainlePuzzles = new Map(loadPack<ChainlePuzzle>("chainle.json").map((p) => [p.id, p]));

function chainlePuzzle(id: string): ChainlePuzzle {
  const p = chainlePuzzles.get(id);
  if (!p) throw new Error(`Unknown Chainle puzzle ${id}`);
  return p;
}

const chainle: ModeEngine = {
  pick: (n) => {
    const byKind = new Map<ChainleKind, string[]>();
    for (const p of chainlePuzzles.values()) byKind.set(kindOf(p), [...(byKind.get(kindOf(p)) ?? []), p.id]);
    const mix = roundMix(n);
    const out: string[] = [];
    for (const kind of ["bridge2", "bridge3", "closest"] as const) {
      const want = mix.filter((k) => k === kind).length;
      out.push(...shuffledSample(byKind.get(kind) ?? [], want));
    }
    return out;
  },
  prompt: (id) => {
    const p = chainlePuzzle(id);
    return { clues: p.clues, kind: kindOf(p), label: KIND_LABELS[kindOf(p)] };
  },
  score: (id, subs) => {
    const p = chainlePuzzle(id);
    return subs.map((s) => {
      const v = judge(p, s.raw);
      const points = v.kind === "scored" ? v.points : 0;
      const detail: Record<string, unknown> = { verdict: s.raw === null ? "none" : v.kind };
      if ("word" in v) detail.word = v.word;
      return { playerId: s.playerId, points, detail };
    });
  },
  revealExtra: (id) => {
    const p = chainlePuzzle(id);
    return { best: p.best, top: topAnswers(p) };
  },
};

export const ENGINES: Partial<Record<Mode, ModeEngine>> = { krillion, chainle };

export function engineFor(mode: Mode): ModeEngine | null {
  return ENGINES[mode] ?? null;
}
