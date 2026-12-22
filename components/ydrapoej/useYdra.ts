"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError } from "@/lib/client";
import type { YdraState } from "@/lib/ydrapoej/rooms";

export type Send = (type: string, input?: Record<string, unknown>) => Promise<string | null>;

/** Polls a Ydrapoej room and sends its actions. Every action answers with the new state, so it shows at once. */
export function useYdra(code: string, token: string | null) {
  const [state, setState] = useState<YdraState | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  // A slow poll can come back after a newer answer; the older one is dropped.
  const take = useCallback((next: YdraState) => {
    setState((old) => (old && old.code === next.code && old.now > next.now ? old : next));
    setError(null);
  }, []);

  const refresh = useCallback(async () => {
    if (!token) return;
    try {
      take(await api<YdraState>(`/api/ydrapoej/${code}`, { token }));
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, "Can't reach the server. Retrying…"));
    }
  }, [code, token, take]);

  /** Returns what went wrong, or null. */
  const send: Send = useCallback(
    async (type, input = {}) => {
      try {
        take(await api<YdraState>(`/api/ydrapoej/${code}/act`, { body: { ...input, type }, token: token ?? undefined }));
        return null;
      } catch (e) {
        refresh();
        return e instanceof ApiError ? e.message : "Can't reach the server. Try again.";
      }
    },
    [code, token, take, refresh],
  );

  useEffect(() => {
    if (!token) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const loop = async () => {
      await refresh();
      if (!stopped) timer = setTimeout(loop, document.hidden ? 4000 : 800);
    };
    loop();
    const wake = () => {
      if (!document.hidden) refresh();
    };
    document.addEventListener("visibilitychange", wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [token, refresh]);

  return { state, error, refresh, send };
}

/** The server's clock, ticking ten times a second. Never runs ahead of it, so a lit buzzer is always really open. */
export function useServerNow(serverNow: number) {
  const offset = useRef(-Infinity);
  const seen = useRef(0);
  if (seen.current !== serverNow) {
    seen.current = serverNow;
    // Network delay only ever makes this too small, so the largest one seen is the closest.
    offset.current = Math.max(offset.current, serverNow - Date.now());
  }
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(t);
  }, []);
  return Date.now() + offset.current;
}
