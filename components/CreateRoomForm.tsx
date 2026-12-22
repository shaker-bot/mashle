"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, rememberName, rememberedName, saveSession } from "@/lib/client";

/** Name, password and host key for a new room, with the game's own choices (children, sent as `extra`) in between. */
export function CreateRoomForm({
  endpoint,
  roomPath,
  extra,
  className = "",
  children,
}: {
  endpoint: string;
  roomPath: string;
  extra?: Record<string, unknown>;
  className?: string;
  children?: React.ReactNode;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [createKey, setCreateKey] = useState("");
  const [keyRequired, setKeyRequired] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setName(rememberedName());
    api<{ hostKeyRequired: boolean }>("/api/config").then((c) => setKeyRequired(c.hostKeyRequired)).catch(() => {});
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api<{ code: string; playerId: string; token: string }>(endpoint, { body: { ...extra, name, password, createKey } });
      rememberName(name.trim());
      saveSession(r.code, { token: r.token, playerId: r.playerId });
      router.push(`${roomPath}/${r.code}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form className={`stack ${className}`} onSubmit={submit}>
      <div className="field">
        <label htmlFor="host-name">Your name</label>
        <input id="host-name" type="text" value={name} maxLength={20} autoComplete="nickname" onChange={(e) => setName(e.target.value)} required />
      </div>
      {children}
      <div className="field">
        <label htmlFor="host-pw">Room password</label>
        <input id="host-pw" type="password" value={password} minLength={4} maxLength={64} autoComplete="new-password" onChange={(e) => setPassword(e.target.value)} required />
        <span className="hint">Share this with the people you invite. Anyone joining needs it.</span>
      </div>
      {keyRequired && (
        <div className="field">
          <label htmlFor="host-key">Host key</label>
          <input id="host-key" type="password" value={createKey} autoComplete="off" onChange={(e) => setCreateKey(e.target.value)} required />
          <span className="hint">Hosting on this site is limited to people with the host key.</span>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn btn-accent btn-big" disabled={busy}>
        {busy && <span className="spinner" aria-hidden />}
        {busy ? "Opening your room…" : "Create room"}
      </button>
    </form>
  );
}
