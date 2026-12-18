import { ensureSchema } from "@/lib/db";
import { getRoomState } from "@/lib/rooms";
import { errorResponse } from "@/lib/errors";
import { session, type Ctx } from "@/lib/http";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: Ctx) {
  try {
    await ensureSchema();
    const { code } = await params;
    return Response.json(await getRoomState(session(req), code), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
