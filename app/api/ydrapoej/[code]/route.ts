import { ensureSchema } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { session, type Ctx } from "@/lib/http";
import { getYdraState } from "@/lib/ydrapoej/rooms";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: Ctx) {
  try {
    await ensureSchema();
    const { code } = await params;
    return Response.json(await getYdraState(session(req), code), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
