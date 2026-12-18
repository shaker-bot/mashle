import { bearer, readToken } from "./auth";

export async function body(req: Request): Promise<Record<string, unknown>> {
  try {
    const data = await req.json();
    return data && typeof data === "object" ? data : {};
  } catch {
    return {};
  }
}

export function session(req: Request) {
  return readToken(bearer(req));
}

export type Ctx = { params: Promise<{ code: string }> };
