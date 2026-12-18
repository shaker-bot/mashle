"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client";
import type { RoomState } from "@/lib/rooms";

/** Polls the room state about once a second (slower when the tab is hidden). */
export function useRoom(code: string, token: string | null) {
  const [state, setState] = useState<RoomState | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      const s = await api<RoomState>(`/api/rooms/${code}/state`, { token });
      setState(s);
      setError(null);
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "Can't reach the server. Retrying…"));
    }
  }, [code, token]);

  useEffect(() => {
    if (!token) return;
    let stopped = false;
    const loop = async () => {
      await refresh();
      if (stopped) return;
      timer.current = setTimeout(loop, document.hidden ? 4000 : 1000);
    };
    loop();
    const wake = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener("visibilitychange", wake);
    return () => {
      stopped = true;
      if (timer.current) clearTimeout(timer.current);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [token, refresh]);

  return { state, error, refresh };
}
