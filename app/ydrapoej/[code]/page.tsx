import { YdraRoom } from "@/components/ydrapoej/YdraRoom";

export default async function YdrapoejRoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <YdraRoom code={code.toUpperCase()} />;
}
