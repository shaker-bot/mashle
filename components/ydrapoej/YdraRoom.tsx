"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { JoinForm } from "../JoinForm";
import { RoomCode } from "../RoomCode";
import { clearSession, loadSession } from "@/lib/client";
import { YdraGame } from "./YdraGame";
import { YdraLobby } from "./YdraLobby";
import { useYdra } from "./useYdra";

export function YdraRoom({ code }: { code: string }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);
  const reload = () => {
    setToken(loadSession(code)?.token ?? null);
    setChecked(true);
  };
  useEffect(reload, [code]);
  const { state, error, refresh, send } = useYdra(code, token);

  useEffect(() => {
    if (error?.status === 421) router.replace(`/room/${code}`);
    if (error?.status === 401 || error?.status === 404) {
      clearSession(code);
      setToken(null);
    }
  }, [error, code, router]);

  if (!checked) return null;

  if (!token) {
    return (
      <div className="center-block enter">
        <p className="eyebrow">You're invited to play Ydrapoej in room</p>
        <RoomCode code={code} />
        {(error?.status === 404 || error?.status === 401) && (
          <p className="notice" style={{ marginBottom: 16 }}>{error.message}</p>
        )}
        <section className="panel">
          <JoinForm fixedCode={code} onJoined={reload} kind="ydrapoej" />
        </section>
      </div>
    );
  }

  if (!state) {
    return error ? (
      <p className="hint">{error.message}</p>
    ) : (
      <p className="loading">
        <span className="spinner" aria-hidden /> Finding your seat…
      </p>
    );
  }

  const leave = () => {
    clearSession(code);
    router.push("/ydrapoej");
  };
  return (
    <>
      {error && (
        <p className="offline" role="status">
          <span className="spinner" aria-hidden /> Connection lost. Reconnecting…
        </p>
      )}
      {state.game ? (
        <YdraGame state={state} game={state.game} send={send} />
      ) : (
        <YdraLobby state={state} token={token} send={send} refresh={refresh} onLeft={leave} />
      )}
    </>
  );
}
