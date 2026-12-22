import { randomInt } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { orm, type Orm, type Tx } from "../db";
import type { Mode } from "../game";
import { packItems } from "../schema";

/** A guess, check or vote a player made during a round (see the moves table). */
export interface Move {
  stage: number;
  seq: number;
  raw: string;
  result: Record<string, unknown>;
  final: boolean;
  /** Milliseconds after the round started. */
  ms: number;
}

export interface Submission {
  playerId: string;
  /** The player's locked-in answer, or null if they never locked one in. */
  raw: string | null;
  /** Milliseconds after the round started that the answer was locked in, or null. */
  ms?: number | null;
  /** Everything this player did during the round through ModeEngine.move, oldest first. */
  moves?: Move[];
}

export interface Scored {
  playerId: string;
  points: number;
  detail: Record<string, unknown>;
}

export interface MoveContext {
  /** 0 for the answering stage, 1 for a second stage such as a vote. */
  stage: number;
  playerId: string;
  /** The text the player sent, trimmed and cut to the mode's maxAnswerLength. Never empty. */
  raw: string;
  /** This player's earlier moves this round, oldest first. */
  mine: Move[];
  /** Every player's answer so far this round, with their moves. Includes players who haven't answered (raw null). */
  everyone: Submission[];
}

export interface MoveOutcome {
  /** Sent back to the player right away and stored with the move. Throw an AppError(400, ...) to refuse a move. */
  result: Record<string, unknown>;
  /** In stage 0: lock this in as the player's answer for the round (they can't make more stage-0 moves). */
  lockIn?: string;
  /** In later stages: this player is done with the stage (counts towards "everyone's in"). */
  done?: boolean;
  /** Set false to send the result back without storing the move (for example a check that changes nothing). */
  store?: boolean;
}

export interface ViewContext {
  stage: number;
  playerId: string;
  everyone: Submission[];
}

/** A question that can be dealt as a round. */
export interface PoolItem {
  id: string;
  /** The mode's own grouping (Chainle's round kind, a ladder's level, a Hot & Cold category), for `plan`. */
  group?: string;
}

/** What the server needs from each game mode. Prompts, views and reveals go to the browser as-is. */
export interface ModeEngine {
  /** Every active question. Must read through `sql`, since dealing calls this inside its transaction. */
  pool(db: Orm | Tx): Promise<PoolItem[]>;
  /**
   * Optional: picks n of the given questions (at least n, all different) and puts them in playing order.
   * It must always return n, even when the groups it would like are used up. Default: a random sample.
   */
  plan?(items: PoolItem[], n: number): string[];
  /** What every player sees during the round. Must not give the answer away. */
  prompt(itemId: string): Promise<Record<string, unknown>>;
  score(itemId: string, subs: Submission[]): Promise<Scored[]>;
  revealExtra(itemId: string, scored: Scored[]): Promise<Record<string, unknown>>;
  /** Optional: handle a move (a guess, a check, a vote) during the round. Called inside a transaction, one at a time per player. */
  move?(itemId: string, ctx: MoveContext): Promise<MoveOutcome>;
  /** Optional: extra data for one player during the round (their guess history, a ballot). Called on every poll, so keep it cheap. */
  view?(itemId: string, ctx: ViewContext): Promise<Record<string, unknown>>;
}

/** Up to n of the items, in random order. */
export function shuffledSample<T>(items: T[], n: number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, Math.max(0, n));
}

/**
 * One question per entry in `mix` (a list of groups, in playing order). When a group runs short, questions from the
 * other groups take its place, so every question gets used before any repeats.
 */
export function pickMix(items: PoolItem[], mix: string[]): string[] {
  const order = [...new Set(mix)];
  const picked = order.flatMap((g) => shuffledSample(items.filter((i) => i.group === g), mix.filter((m) => m === g).length));
  const rest = items.filter((i) => !picked.includes(i));
  picked.push(...shuffledSample(rest, mix.length - picked.length));
  return picked.sort((a, b) => order.indexOf(a.group ?? "") - order.indexOf(b.group ?? "")).map((i) => i.id);
}

/** Content lives in the database (see lib/packs.ts); each server instance caches the items it has used. */
const CACHE_MS = 10 * 60 * 1000;
const cache = new Map<string, { at: number; item: Promise<unknown> }>();

export function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.item as Promise<T>;
  const item = load().catch((e) => {
    cache.delete(key);
    throw e;
  });
  cache.set(key, { at: Date.now(), item });
  return item;
}

/**
 * The active items in a mode's pack that can be dealt as rounds (ids starting with "_" are shared data).
 * `groupField` names the field of the item to use as its group.
 */
export function packPool(mode: Mode, groupField = ""): ModeEngine["pool"] {
  return (db) =>
    db.select({ id: packItems.id, group: sql<string>`coalesce(${packItems.data}->>${groupField}, '')` }).from(packItems)
      .where(and(eq(packItems.mode, mode), eq(packItems.active, true), sql`left(${packItems.id}, 1) <> '_'`)).then((r) => r);
}

/**
 * One item from a mode's pack (see lib/packs.ts). Inactive items are still served: a game in
 * progress may have been dealt one before it was retired.
 */
export function packItem<T>(mode: Mode, id: string): Promise<T> {
  return cached(`p:${mode}:${id}`, async () => {
    const [row] = await orm().select({ data: packItems.data }).from(packItems).where(and(eq(packItems.mode, mode), eq(packItems.id, id)));
    if (!row) throw new Error(`Unknown ${mode} item ${id}`);
    return { ...row.data, id } as T;
  });
}
