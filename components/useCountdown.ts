"use client";

import { useEffect, useState } from "react";

/** Seconds left until `endsAt`, corrected for the gap between this device's clock and the server's. */
export function useCountdown(endsAt: string | null, serverNow: string) {
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setOffset(new Date(serverNow).getTime() - Date.now());
  }, [serverNow]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);

  if (!endsAt) return null;
  const ms = new Date(endsAt).getTime() - (now + offset);
  return Math.max(0, ms / 1000);
}
