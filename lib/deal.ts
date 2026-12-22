import { and, count, eq, sql } from "drizzle-orm";
import { now, type Db, type Tx } from "./db";
import { packItems, usedItems, type AnyMode } from "./schema";
import { AppError } from "./errors";
import { MODES, type Mode } from "./game";
import { engineFor } from "./modes";
import { shuffledSample } from "./modes/shared";

const NO_CLUES = "No clues are loaded yet. Run npm run db:seed against this database.";

/** Held until the transaction ends, so two games starting together can't be dealt the same question. */
export async function lockMode(tx: Tx, mode: AnyMode) {
  await tx.execute(sql`select pg_advisory_xact_lock(7331004, hashtext(${mode}))`);
}

/** Forgets which of a mode's questions have been used. */
export async function resetUsed(tx: Tx, mode: AnyMode) {
  await lockMode(tx, mode);
  await tx.delete(usedItems).where(eq(usedItems.mode, mode));
}

/** Records that these questions have been dealt. */
export async function markUsed(tx: Tx, mode: AnyMode, ids: string[]) {
  await tx.insert(usedItems).values(ids.map((id) => ({ mode, id })))
    .onConflictDoUpdate({ target: [usedItems.mode, usedItems.id], set: { usedAt: now } });
}

/**
 * Picks a game's questions, one id per round, and marks them used. A question doesn't come back until every active
 * question in its mode has been used, whichever room used it; then the mode starts over.
 */
export async function dealItems(tx: Tx, mode: Mode, n: number): Promise<string[]> {
  const engine = engineFor(mode);
  if (!engine) throw new AppError(409, "This mode isn't playable yet.");
  const plan = engine.plan ?? ((items, count) => shuffledSample(items, count).map((i) => i.id));

  await lockMode(tx, mode);
  const pool = await engine.pool(tx);
  if (pool.length === 0) throw new AppError(503, NO_CLUES);
  const used = new Set((await tx.select({ id: usedItems.id }).from(usedItems).where(eq(usedItems.mode, mode))).map((r) => r.id));

  const count = Math.min(n, pool.length);
  let from = pool.filter((i) => !used.has(i.id));
  if (from.length < count) {
    // The last few unused questions all go in, and the rest of the game comes from a fresh start.
    await tx.delete(usedItems).where(eq(usedItems.mode, mode));
    const last = new Set(from.map((i) => i.id));
    const fill = new Set(plan(pool.filter((i) => !last.has(i.id)), count - last.size));
    from = pool.filter((i) => last.has(i.id) || fill.has(i.id));
  }
  const ids = plan(from, count);
  await markUsed(tx, mode, ids);
  // Only a pack smaller than one game ever repeats a question within it.
  return Array.from({ length: n }, (_, i) => ids[i % ids.length]);
}

export interface QuestionCount {
  total: number;
  unused: number;
}

/** How many active questions each mode has, and how many of those are still unused. */
export async function questionCounts(db: Db): Promise<Record<Mode, QuestionCount>> {
  const rows = await db
    .select({ mode: packItems.mode, total: count(), unused: sql<number>`(count(*) filter (where ${usedItems.id} is null))::int` })
    .from(packItems)
    .leftJoin(usedItems, and(eq(usedItems.mode, packItems.mode), eq(usedItems.id, packItems.id)))
    .where(and(eq(packItems.active, true), sql`left(${packItems.id}, 1) <> '_'`))
    .groupBy(packItems.mode);
  const byMode = new Map(rows.map((r) => [r.mode, { total: r.total, unused: r.unused }]));
  return Object.fromEntries(MODES.map((m) => [m, byMode.get(m) ?? { total: 0, unused: 0 }])) as Record<Mode, QuestionCount>;
}
