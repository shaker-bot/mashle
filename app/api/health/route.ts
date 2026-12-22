import { db, ensureSchema, orm } from "@/lib/db";
import { questionCounts } from "@/lib/deal";
import { setupHint } from "@/lib/errors";
import { YDRAPOEJ } from "@/lib/rooms";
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
    const counts = await questionCounts(orm());
    const modes = Object.fromEntries(
      MODES.map((m) => {
        const { total: available, unused } = counts[m];
        return [m, { name: MODE_NAMES[m], ready: available > 0, available, unused, of: ITEM_KIND[m] }];
      }),
    );
    const [{ boards }] = await db()<{ boards: number }[]>`select count(*)::int as boards from pack_items where mode = ${YDRAPOEJ} and active`;
    const empty = MODES.filter((m) => !counts[m].total).map((m) => MODE_NAMES[m]);
    if (!boards) empty.push("Ydrapoej");
    const body = {
      ok: empty.length === 0,
      database: "connected",
      modes,
      ydrapoej: { ready: boards > 0, boards },
      ...(empty.length ? { problem: `No content loaded for ${empty.join(", ")}. Run npm run db:seed.` } : {}),
    };
    return Response.json(body, { status: empty.length ? 503 : 200, headers: noStore });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, problem: setupHint(e) ?? "Unknown database error. See the server logs." }, { status: 503, headers: noStore });
  }
}
