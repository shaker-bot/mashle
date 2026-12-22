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
 * Krillion and Chainle used to have tables of their own. Copies any question that's only in those into pack_items, as
 * inactive so a game that was dealt it can still finish, checks that nothing is missing, then drops them. It all happens
 * in one transaction, so a failure leaves the old tables as they were. Run it after syncModePack. Returns the names of
 * the tables dropped, none once they're gone.
 */
export async function dropOldTables(sql: postgres.Sql): Promise<string[]> {
  return sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(7331003)`;
    const old = [
      { mode: "krillion", table: "krillion_clues", data: tx`jsonb_build_object('clue', clue, 'answers', answers)` },
      { mode: "chainle", table: "chainle_puzzles", data: tx`jsonb_build_object('clues', clues, 'best', best, 'answers', answers)` },
    ];
    const dropped: string[] = [];
    for (const { mode, table, data } of old) {
      const [{ exists }] = await tx<{ exists: boolean }[]>`select to_regclass(${table}) is not null as exists`;
      if (!exists) continue;
      await tx`
        insert into pack_items (mode, id, data, active) select ${mode}, id, ${data}, false from ${tx(table)}
        on conflict (mode, id) do nothing`;
      const [{ missing }] = await tx<{ missing: number }[]>`
        select count(*)::int as missing from ${tx(table)} o
        where not exists (select 1 from pack_items p where p.mode = ${mode} and p.id = o.id)`;
      if (missing) throw new Error(`${missing} questions in ${table} aren't in pack_items, so it wasn't dropped`);
      await tx`drop table ${tx(table)}`;
      dropped.push(table);
    }
    return dropped;
  });
}
