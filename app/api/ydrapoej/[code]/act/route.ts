import { ensureSchema } from "@/lib/db";
import { errorResponse } from "@/lib/errors";
import { body, session, type Ctx } from "@/lib/http";
import { ydraAct } from "@/lib/ydrapoej/rooms";

/** Everything a player can do in a Ydrapoej room. Answers with the room as it stands afterwards. */
export async function POST(req: Request, { params }: Ctx) {
  try {
    await ensureSchema();
    const { code } = await params;
    return Response.json(await ydraAct(session(req), code, await body(req)));
  } catch (e) {
    return errorResponse(e);
  }
}
