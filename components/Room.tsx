"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { JoinForm } from "./JoinForm";
import { Lobby } from "./Lobby";
import { Game } from "./Game";
import { useRoom } from "./useRoom";
import { clearSession, loadSession } from "@/lib/client";

export function Room({ code }: { code: string }) {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [checked, setChecked] = useState(false);

  const reload = () => {
    setToken(loadSession(code)?.token ?? null);
    setChecked(true);
  };
  useEffect(reload, [code]);

  const { state, error, refresh } = useRoom(code, token);

  // A session the server no longer accepts (removed, room closed) sends you back to the join form.
  useEffect(() => {
    if (error && (error.status === 401 || error.status === 404)) {
      clearSession(code);
      setToken(null);
    }
  }, [error, code]);

  if (!checked) return null;

  if (!token) {
    return (
      <div className="center-block">
        <p className="eyebrow">Room</p>
        <div className="room-code" style={{ margin: "6px 0 20px" }}>{code}</div>
        {error?.status === 404 && <p className="notice" style={{ marginBottom: 16 }}>That room has closed.</p>}
        {error?.status === 401 && <p className="notice" style={{ marginBottom: 16 }}>{error.message}</p>}
        <JoinForm fixedCode={code} onJoined={reload} />
      </div>
    );
  }

  if (!state) {
    return <p className="hint">{error ? error.message : "Loading room…"}</p>;
  }

  if (state.phase === "lobby") {
    return (
      <Lobby
        state={state}
        token={token}
        refresh={refresh}
        onLeft={() => {
          clearSession(code);
          router.push("/");
        }}
      />
    );
  }

  return <Game state={state} token={token} refresh={refresh} />;
}
