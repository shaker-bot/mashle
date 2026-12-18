import { ensureSchema } from "@/lib/db";
import { createRoom } from "@/lib/rooms";
import { errorResponse } from "@/lib/errors";
import { body } from "@/lib/http";

export async function POST(req: Request) {
  try {
    await ensureSchema();
    const b = await body(req);
    const result = await createRoom({ name: b.name, password: b.password, mode: b.mode, rounds: b.rounds, createKey: b.createKey });
    return Response.json(result, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}
