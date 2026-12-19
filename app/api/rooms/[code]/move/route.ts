import { ensureSchema } from "@/lib/db";
import { move } from "@/lib/rooms";
import { errorResponse } from "@/lib/errors";
import { body, session, type Ctx } from "@/lib/http";

/** A guess, check or vote during a round. Answers with the result for this player only. */
export async function POST(req: Request, { params }: Ctx) {
  try {
    await ensureSchema();
    const { code } = await params;
    const b = await body(req);
    const result = await move(session(req), code, { round: b.round, stage: b.stage, input: b.input });
    return Response.json({ ok: true, result });
  } catch (e) {
    return errorResponse(e);
  }
}
