import { db, ensureSchema } from "@/lib/db";
import { setupHint } from "@/lib/errors";
import { MODES, MODE_NAMES, type Mode } from "@/lib/game";

export const dynamic = "force-dynamic";

/** What one round of each mode is dealt from, as it should read in the health report. */
const ITEM_KIND: Record<Mode, string> = {
  krillion: "clues",
  chainle: "puzzles",
  hotcold: "secret words",
  herd: "prompts",
  ladder: "ladders",
  fakedef: "words",
};

const noStore = { "cache-control": "no-store" };

/**
 * Says whether the server can reach its database and how much content each mode has loaded, for checking a
 * fresh deploy. Reveals no settings.
 */
export async function GET() {
  try {
    await ensureSchema();
    const rows = await db()<{ mode: string; n: number }[]>`
      select 'krillion' as mode, count(*)::int as n from krillion_clues where active
      union all
      select 'chainle', count(*)::int from chainle_puzzles where active
      union all
      select mode, count(*)::int from pack_items where active and left(id, 1) <> '_' group by mode`;
    const counts = new Map(rows.map((r) => [r.mode, r.n]));
    const modes = Object.fromEntries(
      MODES.map((m) => {
        const available = counts.get(m) ?? 0;
        return [m, { name: MODE_NAMES[m], ready: available > 0, available, of: ITEM_KIND[m] }];
      }),
    );
    const empty = MODES.filter((m) => !counts.get(m)).map((m) => MODE_NAMES[m]);
    const body = {
      ok: empty.length === 0,
      database: "connected",
      modes,
      ...(empty.length ? { problem: `No content loaded for ${empty.join(", ")}. Run npm run db:seed.` } : {}),
    };
    return Response.json(body, { status: empty.length ? 503 : 200, headers: noStore });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, problem: setupHint(e) ?? "Unknown database error. See the server logs." }, { status: 503, headers: noStore });
  }
}
