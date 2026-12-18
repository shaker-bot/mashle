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
    <div className="home-hero">
      <div>
        <h1 className="enter">Word games for the people you invite.</h1>
        <p className="lede enter enter-1">Grab a room code and the password from your host, or start a room of your own and pick the game.</p>
        <div className="tabs enter enter-2" role="tablist" data-active={tab}>
          <button className="tab" role="tab" aria-selected={tab === "join"} onClick={() => setTab("join")}>
            Join a room
          </button>
          <button className="tab" role="tab" aria-selected={tab === "host"} onClick={() => setTab("host")}>
            Host a room
          </button>
        </div>
        <section className="panel enter enter-3" style={{ maxWidth: 520 }}>
          <div key={tab} className="enter">{tab === "join" ? <JoinForm /> : <HostForm />}</div>
        </section>
      </div>
      <aside className="previews" aria-label="The games">
        <div className="preview mode-krillion enter enter-2">
          <div className="mode-name">Krillion</div>
          <p className="hint">Name something that fits. The rarer, the better.</p>
          <div className="preview-sample">
            <span className="preview-clue">Things in a fridge</span>
            <span className="chip" style={{ "--i": 0 } as React.CSSProperties}>pickles · Deep Cut</span>
          </div>
        </div>
        <div className="preview mode-chainle enter enter-3">
          <div className="mode-name">Chainle</div>
          <p className="hint">Find the one word that links them all.</p>
          <div className="preview-sample">
            <span className="preview-clue">pepper + spicy</span>
            <span className="chip" style={{ "--i": 2 } as React.CSSProperties}>sauce · 1000</span>
          </div>
        </div>
      </aside>
    </div>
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
      <button className="btn btn-accent btn-big" disabled={busy}>
        {busy && <span className="spinner" aria-hidden />}
        {busy ? "Opening your room…" : "Create room"}
      </button>
    </form>
  );
}
