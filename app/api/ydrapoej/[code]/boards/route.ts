import { ensureSchema } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { session, type Ctx } from "@/lib/http";
import { listBoards } from "@/lib/ydrapoej/rooms";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: Ctx) {
  try {
    await ensureSchema();
    const { code } = await params;
    return Response.json(await listBoards(session(req), code), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
