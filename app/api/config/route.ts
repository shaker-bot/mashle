export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ hostKeyRequired: Boolean(process.env.CREATE_ROOM_KEY) });
}
