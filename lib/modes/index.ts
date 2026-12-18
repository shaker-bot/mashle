import { randomInt } from "node:crypto";
import krillionPack from "@/data/krillion.json";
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

const krillionClues = new Map((krillionPack as KrillionClue[]).map((c) => [c.id, c]));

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

export const ENGINES: Partial<Record<Mode, ModeEngine>> = { krillion };

export function engineFor(mode: Mode): ModeEngine | null {
  return ENGINES[mode] ?? null;
}
