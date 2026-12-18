import type postgres from "postgres";
import type { ChainlePuzzle } from "./modes/chainle";
import type { KrillionClue } from "./modes/krillion";

// This file is also run by scripts/seed.ts under plain Node, so it may only import types.

export interface SyncCounts {
  changed: number;
  deactivated: number;
  total: number;
}

const BATCH = 100;

/**
 * Makes the clue tables match the pack files: inserts new items, updates changed ones, and marks items
 * that are no longer in the files inactive. Safe to run again; unchanged rows aren't touched.
 */
export async function syncPacks(sql: postgres.Sql, krillion: KrillionClue[], chainle: ChainlePuzzle[]) {
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(7331002)`;

    let kChanged = 0;
    for (let i = 0; i < krillion.length; i += BATCH) {
      const rows = krillion.slice(i, i + BATCH).map((c) => ({ id: c.id, clue: c.clue, answers: c.answers }));
      const res = await tx`
        insert into krillion_clues (id, clue, answers)
        select id, clue, answers from jsonb_to_recordset(${tx.json(rows as postgres.JSONValue)})
          as x(id text, clue text, answers jsonb)
        on conflict (id) do update set clue = excluded.clue, answers = excluded.answers, active = true, updated_at = now()
        where (krillion_clues.clue, krillion_clues.answers, krillion_clues.active)
          is distinct from (excluded.clue, excluded.answers, true)`;
      kChanged += res.count;
    }
    const kGone = await tx`
      update krillion_clues set active = false, updated_at = now()
      where active and id <> all(${krillion.map((c) => c.id)})`;

    let cChanged = 0;
    for (let i = 0; i < chainle.length; i += BATCH) {
      const rows = chainle.slice(i, i + BATCH).map((p) => ({ id: p.id, clues: p.clues, best: p.best, answers: p.answers }));
      const res = await tx`
        insert into chainle_puzzles (id, clues, best, answers)
        select id, clues, best, answers from jsonb_to_recordset(${tx.json(rows as postgres.JSONValue)})
          as x(id text, clues text[], best text, answers jsonb)
        on conflict (id) do update set clues = excluded.clues, best = excluded.best, answers = excluded.answers,
          active = true, updated_at = now()
        where (chainle_puzzles.clues, chainle_puzzles.best, chainle_puzzles.answers, chainle_puzzles.active)
          is distinct from (excluded.clues, excluded.best, excluded.answers, true)`;
      cChanged += res.count;
    }
    const cGone = await tx`
      update chainle_puzzles set active = false, updated_at = now()
      where active and id <> all(${chainle.map((p) => p.id)})`;

    return {
      krillion: { changed: kChanged, deactivated: kGone.count, total: krillion.length } satisfies SyncCounts,
      chainle: { changed: cChanged, deactivated: cGone.count, total: chainle.length } satisfies SyncCounts,
    };
  });
}

/** An item in data/packs/<mode>.json. Everything but the id is stored as the row's data. */
export interface PackItem {
  id: string;
  [key: string]: unknown;
}

/**
 * Same as syncPacks, for the newer modes that keep their content in the shared pack_items table.
 * Ids starting with "_" are shared data for the mode (a word list, say) rather than rounds.
 */
export async function syncModePack(sql: postgres.Sql, mode: string, items: PackItem[]): Promise<SyncCounts> {
  const ids = new Set<string>();
  for (const it of items) {
    if (typeof it.id !== "string" || !it.id) throw new Error(`${mode}: every item needs a string id`);
    if (ids.has(it.id)) throw new Error(`${mode}: duplicate id ${it.id}`);
    ids.add(it.id);
  }
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(7331003)`;
    let changed = 0;
    for (let i = 0; i < items.length; i += BATCH) {
      const rows = items.slice(i, i + BATCH).map(({ id, ...data }) => ({ id, data }));
      const res = await tx`
        insert into pack_items (mode, id, data)
        select ${mode}, id, data from jsonb_to_recordset(${tx.json(rows as postgres.JSONValue)}) as x(id text, data jsonb)
        on conflict (mode, id) do update set data = excluded.data, active = true, updated_at = now()
        where (pack_items.data, pack_items.active) is distinct from (excluded.data, true)`;
      changed += res.count;
    }
    const gone = await tx`
      update pack_items set active = false, updated_at = now()
      where mode = ${mode} and active and id <> all(${[...ids]})`;
    return { changed, deactivated: gone.count, total: items.length };
  });
}
