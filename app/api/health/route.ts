import { db, ensureSchema } from "@/lib/db";
import { setupHint } from "@/lib/errors";

export const dynamic = "force-dynamic";

/** Says whether the server can reach its database, for checking a fresh deploy. Reveals no settings. */
export async function GET() {
  try {
    await ensureSchema();
    const [c] = await db()<{ krillion: number; chainle: number }[]>`
      select (select count(*)::int from krillion_clues where active) as krillion,
             (select count(*)::int from chainle_puzzles where active) as chainle`;
    const more = await db()<{ mode: string; n: number }[]>`
      select mode, count(*)::int as n from pack_items where active and left(id, 1) <> '_' group by mode order by mode`;
    const clues: Record<string, number> = { krillion: c.krillion, chainle: c.chainle, ...Object.fromEntries(more.map((r) => [r.mode, r.n])) };
    if (!clues.krillion || !clues.chainle)
      return Response.json({ ok: false, database: "connected", clues, problem: "No clues loaded. Run npm run db:seed." }, { status: 503, headers: { "cache-control": "no-store" } });
    return Response.json({ ok: true, database: "connected", clues }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, problem: setupHint(e) ?? "Unknown database error. See the server logs." }, { status: 503 });
  }
}
