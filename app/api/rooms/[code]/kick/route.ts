import { ensureSchema } from "@/lib/db";
import { kickPlayer } from "@/lib/rooms";
import { errorResponse } from "@/lib/errors";
import { body, session, type Ctx } from "@/lib/http";

export async function POST(req: Request, { params }: Ctx) {
  try {
    await ensureSchema();
    const { code } = await params;
    const b = await body(req);
    await kickPlayer(session(req), code, b.playerId);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
