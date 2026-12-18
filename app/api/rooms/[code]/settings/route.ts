import { ensureSchema } from "@/lib/db";
import { updateSettings } from "@/lib/rooms";
import { errorResponse } from "@/lib/errors";
import { body, session, type Ctx } from "@/lib/http";

export async function POST(req: Request, { params }: Ctx) {
  try {
    await ensureSchema();
    const { code } = await params;
    const b = await body(req);
    await updateSettings(session(req), code, { mode: b.mode, rounds: b.rounds });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
