import type postgres from "postgres";
import { AppError } from "./errors";
import { MODES, type Mode } from "./game";
import { engineFor } from "./modes";
import { shuffledSample } from "./modes/shared";

const NO_CLUES = "No clues are loaded yet. Run npm run db:seed against this database.";

type Tx = postgres.TransactionSql;

/** Held until the transaction ends, so two games starting together can't be dealt the same question. */
async function lockMode(tx: Tx, mode: Mode) {
  await tx`select pg_advisory_xact_lock(7331004, hashtext(${mode}))`;
}

/** Forgets which of a mode's questions have been used. */
export async function resetUsed(tx: Tx, mode: Mode) {
  await lockMode(tx, mode);
  await tx`delete from used_items where mode = ${mode}`;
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
  const used = new Set((await tx<{ id: string }[]>`select id from used_items where mode = ${mode}`).map((r) => r.id));

  const count = Math.min(n, pool.length);
  let from = pool.filter((i) => !used.has(i.id));
  if (from.length < count) {
    // The last few unused questions all go in, and the rest of the game comes from a fresh start.
    await tx`delete from used_items where mode = ${mode}`;
    const last = new Set(from.map((i) => i.id));
    const fill = new Set(plan(pool.filter((i) => !last.has(i.id)), count - last.size));
    from = pool.filter((i) => last.has(i.id) || fill.has(i.id));
  }
  const ids = plan(from, count);
  await tx`
    insert into used_items (mode, id) select ${mode}, unnest(${ids}::text[])
    on conflict (mode, id) do update set used_at = now()`;
  // Only a pack smaller than one game ever repeats a question within it.
  return Array.from({ length: n }, (_, i) => ids[i % ids.length]);
}

export interface QuestionCount {
  total: number;
  unused: number;
}

/** How many active questions each mode has, and how many of those are still unused. */
export async function questionCounts(sql: postgres.Sql): Promise<Record<Mode, QuestionCount>> {
  const rows = await sql<{ mode: Mode; total: number; unused: number }[]>`
    select i.mode, count(*)::int as total, (count(*) filter (where u.id is null))::int as unused
    from (
      select 'krillion' as mode, id from krillion_clues where active
      union all
      select 'chainle', id from chainle_puzzles where active
      union all
      select mode, id from pack_items where active and left(id, 1) <> '_'
    ) i
    left join used_items u on u.mode = i.mode and u.id = i.id
    group by i.mode`;
  const byMode = new Map(rows.map((r) => [r.mode, { total: r.total, unused: r.unused }]));
  return Object.fromEntries(MODES.map((m) => [m, byMode.get(m) ?? { total: 0, unused: 0 }])) as Record<Mode, QuestionCount>;
}
