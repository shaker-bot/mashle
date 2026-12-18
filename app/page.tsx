"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ModePicker } from "@/components/ModePicker";
import { RoundsStepper } from "@/components/RoundsStepper";
import { JoinForm } from "@/components/JoinForm";
import { api, rememberName, rememberedName, saveSession } from "@/lib/client";
import { DEFAULT_ROUNDS, type Mode } from "@/lib/game";

export default function Home() {
  const [tab, setTab] = useState<"join" | "host">("join");
  return (
    <>
      <h1>Word games for the people you invite.</h1>
      <p className="lede">Join a room with its code and password, or host one and choose the game.</p>
      <div className="tabs" role="tablist">
        <button className="tab" role="tab" aria-selected={tab === "join"} onClick={() => setTab("join")}>
          Join a room
        </button>
        <button className="tab" role="tab" aria-selected={tab === "host"} onClick={() => setTab("host")}>
          Host a room
        </button>
      </div>
      <div style={{ maxWidth: 480 }}>{tab === "join" ? <JoinForm /> : <HostForm />}</div>
    </>
  );
}

function HostForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [mode, setMode] = useState<Mode>("krillion");
  const [rounds, setRounds] = useState(DEFAULT_ROUNDS);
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
      const r = await api<{ code: string; playerId: string; token: string }>("/api/rooms", {
        body: { name, password, mode, rounds, createKey },
      });
      rememberName(name.trim());
      saveSession(r.code, { token: r.token, playerId: r.playerId });
      router.push(`/room/${r.code}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form className={`stack mode-${mode}`} onSubmit={submit}>
      <div className="field">
        <label htmlFor="host-name">Your name</label>
        <input id="host-name" type="text" value={name} maxLength={20} autoComplete="nickname" onChange={(e) => setName(e.target.value)} required />
      </div>
      <div className="field">
        <span className="label">Game</span>
        <ModePicker value={mode} onChange={setMode} />
      </div>
      <div className="field">
        <span className="label">Rounds</span>
        <div className="row">
          <RoundsStepper value={rounds} onChange={setRounds} />
          <span className="hint">Between 6 and 10.</span>
        </div>
      </div>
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
      <button className="btn btn-accent" disabled={busy}>
        {busy ? "Creating room…" : "Create room"}
      </button>
    </form>
  );
}
