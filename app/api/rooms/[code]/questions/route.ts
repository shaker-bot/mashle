import { ensureSchema } from "@/lib/db";
import { questionsLeft, resetQuestions } from "@/lib/rooms";
import { errorResponse } from "@/lib/errors";
import { session, type Ctx } from "@/lib/http";

export const dynamic = "force-dynamic";

/** How many of the mode's questions haven't come up yet. */
export async function GET(req: Request, { params }: Ctx) {
  try {
    await ensureSchema();
    const { code } = await params;
    return Response.json(await questionsLeft(session(req), code));
  } catch (e) {
    return errorResponse(e);
  }
}

/** Host only: makes all of the mode's questions available again. */
export async function POST(req: Request, { params }: Ctx) {
  try {
    await ensureSchema();
    const { code } = await params;
    await resetQuestions(session(req), code);
    return Response.json(await questionsLeft(session(req), code));
  } catch (e) {
    return errorResponse(e);
  }
}
