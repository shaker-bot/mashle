import { db, ensureSchema } from "@/lib/db";
import { setupHint } from "@/lib/errors";

export const dynamic = "force-dynamic";

/** Says whether the server can reach its database, for checking a fresh deploy. Reveals no settings. */
export async function GET() {
  try {
    await ensureSchema();
    await db()`select 1`;
    return Response.json({ ok: true, database: "connected" }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    console.error(e);
    return Response.json({ ok: false, problem: setupHint(e) ?? "Unknown database error. See the server logs." }, { status: 503 });
  }
}
