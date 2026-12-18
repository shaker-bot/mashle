import { randomInt } from "node:crypto";
import { db } from "../db";
import { AppError } from "../errors";
import type { Mode } from "../game";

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

/** What the server needs from each game mode. Prompts, views and reveals go to the browser as-is. */
export interface ModeEngine {
  /** Picks n item ids for a game, one per round. */
  pick(n: number): Promise<string[]>;
  /** What every player sees during the round. Must not give the answer away. */
  prompt(itemId: string): Promise<Record<string, unknown>>;
  score(itemId: string, subs: Submission[]): Promise<Scored[]>;
  revealExtra(itemId: string, scored: Scored[]): Promise<Record<string, unknown>>;
  /** Optional: handle a move (a guess, a check, a vote) during the round. Called inside a transaction, one at a time per player. */
  move?(itemId: string, ctx: MoveContext): Promise<MoveOutcome>;
  /** Optional: extra data for one player during the round (their guess history, a ballot). Called on every poll, so keep it cheap. */
  view?(itemId: string, ctx: ViewContext): Promise<Record<string, unknown>>;
}

export function shuffledSample<T>(items: T[], n: number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  const out: T[] = [];
  while (out.length < n && a.length) out.push(a[out.length % a.length]);
  return out;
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

export const NO_CLUES = "No clues are loaded yet. Run npm run db:seed against this database.";

/** Ids of the active items in a mode's pack that can be dealt as rounds (ids starting with "_" are shared data). */
export async function packIds(mode: Mode): Promise<string[]> {
  const rows = await db()<{ id: string }[]>`
    select id from pack_items where mode = ${mode} and active and left(id, 1) <> '_'`;
  if (rows.length === 0) throw new AppError(503, NO_CLUES);
  return rows.map((r) => r.id);
}

/** One item from a mode's pack (the object from data/packs/<mode>.json). Inactive items are still served. */
export function packItem<T>(mode: Mode, id: string): Promise<T> {
  return cached(`p:${mode}:${id}`, async () => {
    const [row] = await db()<{ data: T }[]>`select data from pack_items where mode = ${mode} and id = ${id}`;
    if (!row) throw new Error(`Unknown ${mode} item ${id}`);
    return row.data;
  });
}
