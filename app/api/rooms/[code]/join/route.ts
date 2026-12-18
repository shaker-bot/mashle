import { ensureSchema } from "@/lib/db";
import { joinRoom } from "@/lib/rooms";
import { errorResponse } from "@/lib/errors";
import { body, type Ctx } from "@/lib/http";

export async function POST(req: Request, { params }: Ctx) {
  try {
    await ensureSchema();
    const { code } = await params;
    const b = await body(req);
    return Response.json(await joinRoom(code, { name: b.name, password: b.password }));
  } catch (e) {
    return errorResponse(e);
  }
}
