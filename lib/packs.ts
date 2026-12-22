import { and, eq, notInArray, sql } from "drizzle-orm";
import type { Db } from "./db";
import { packItems, type AnyMode } from "./schema.ts";

// This file is also run by scripts/seed.ts under plain Node, so files it imports for more than types need their extension.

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
export async function syncModePack(conn: Pick<Db, "transaction">, mode: AnyMode, items: PackItem[]): Promise<SyncCounts> {
  const ids = new Set<string>();
  for (const it of items) {
    if (typeof it.id !== "string" || !it.id) throw new Error(`${mode}: every item needs a string id`);
    if (ids.has(it.id)) throw new Error(`${mode}: duplicate id ${it.id}`);
    ids.add(it.id);
  }
  return conn.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(7331003)`);
    let changed = 0;
    for (let i = 0; i < items.length; i += BATCH) {
      const res = await tx.insert(packItems)
        .values(items.slice(i, i + BATCH).map(({ id, ...data }) => ({ mode, id, data })))
        .onConflictDoUpdate({
          target: [packItems.mode, packItems.id],
          set: { data: sql`excluded.data`, active: true, updatedAt: sql`now()` },
          setWhere: sql`(${packItems.data}, ${packItems.active}) is distinct from (excluded.data, true)`,
        });
      changed += res.count;
    }
    const gone = await tx.update(packItems).set({ active: false, updatedAt: sql`now()` })
      .where(and(eq(packItems.mode, mode), eq(packItems.active, true), notInArray(packItems.id, [...ids])));
    return { changed, deactivated: gone.count, total: items.length };
  });
}
