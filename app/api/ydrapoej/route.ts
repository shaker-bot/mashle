import { errorResponse } from "@/lib/errors";
import { body } from "@/lib/http";
import { createYdraRoom } from "@/lib/ydrapoej/rooms";

export async function POST(req: Request) {
  try {
    const b = await body(req);
    return Response.json(await createYdraRoom({ name: b.name, password: b.password, createKey: b.createKey }), { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
