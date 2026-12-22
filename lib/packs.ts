import type postgres from "postgres";

// This file is also run by scripts/seed.ts under plain Node, so it may only import types.

export interface SyncCounts {
  changed: number;
  deactivated: number;
  total: number;
}

const BATCH = 100;

/** An item in a mode's pack file. Everything but the id is stored as the row's data. */
export interface PackItem {
  id: string;
  [key: string]: unknown;
}

/**
 * Makes a mode's rows in pack_items match its pack file: inserts new items, updates changed ones, and marks items
 * that are no longer in the file inactive. Safe to run again; unchanged rows aren't touched.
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

/**
 * Krillion and Chainle used to have tables of their own. Copies over any question that's only in those, as inactive,
 * so a game that was dealt one before the move can still finish. Run it after syncModePack. Does nothing once the old
 * tables are gone.
 */
export async function copyOldTables(sql: postgres.Sql): Promise<number> {
  const [old] = await sql<{ krillion: boolean; chainle: boolean }[]>`
    select to_regclass('krillion_clues') is not null as krillion, to_regclass('chainle_puzzles') is not null as chainle`;
  let copied = 0;
  if (old.krillion) {
    const res = await sql`
      insert into pack_items (mode, id, data, active)
      select 'krillion', id, jsonb_build_object('clue', clue, 'answers', answers), false from krillion_clues
      on conflict (mode, id) do nothing`;
    copied += res.count;
  }
  if (old.chainle) {
    const res = await sql`
      insert into pack_items (mode, id, data, active)
      select 'chainle', id, jsonb_build_object('clues', clues, 'best', best, 'answers', answers), false from chainle_puzzles
      on conflict (mode, id) do nothing`;
    copied += res.count;
  }
  return copied;
}
