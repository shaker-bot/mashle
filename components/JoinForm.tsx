"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, rememberName, rememberedName, saveSession } from "@/lib/client";

export function JoinForm({ fixedCode, onJoined }: { fixedCode?: string; onJoined?: () => void }) {
  const router = useRouter();
  const [code, setCode] = useState(fixedCode ?? "");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => setName(rememberedName()), []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const clean = code.trim().toUpperCase();
    try {
      const r = await api<{ code: string; playerId: string; token: string }>(`/api/rooms/${encodeURIComponent(clean)}/join`, {
        body: { name, password },
      });
      rememberName(name.trim());
      saveSession(r.code, { token: r.token, playerId: r.playerId });
      if (onJoined) onJoined();
      else router.push(`/room/${r.code}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="stack" onSubmit={submit}>
      {!fixedCode && (
        <div className="field">
          <label htmlFor="join-code">Room code</label>
          <input id="join-code" className="code-input" type="text" value={code} maxLength={5} autoComplete="off" autoCapitalize="characters" spellCheck={false} onChange={(e) => setCode(e.target.value)} required />
        </div>
      )}
      <div className="field">
        <label htmlFor="join-name">Your name</label>
        <input id="join-name" type="text" value={name} maxLength={20} autoComplete="nickname" onChange={(e) => setName(e.target.value)} required />
        <span className="hint">Rejoining? Use the same name to get your seat and score back.</span>
      </div>
      <div className="field">
        <label htmlFor="join-pw">Room password</label>
        <input id="join-pw" type="password" value={password} autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} required />
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn btn-big" disabled={busy}>
        {busy && <span className="spinner" aria-hidden />}
        {busy ? "Joining…" : "Join room"}
      </button>
    </form>
  );
}
