import { returnToLobby } from "@/lib/rooms";
import { errorResponse } from "@/lib/errors";
import { session, type Ctx } from "@/lib/http";

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { code } = await params;
    await returnToLobby(session(req), code);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
