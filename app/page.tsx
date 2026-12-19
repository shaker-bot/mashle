"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ModePicker } from "@/components/ModePicker";
import { RoundsStepper } from "@/components/RoundsStepper";
import { JoinForm } from "@/components/JoinForm";
import { api, rememberName, rememberedName, saveSession } from "@/lib/client";
import { DEFAULT_ROUNDS, MODE_NAMES, type Mode } from "@/lib/game";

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
        {PREVIEWS.map((p, i) => (
          <div key={p.mode} className={`preview mode-${p.mode} enter enter-${Math.min(i + 2, 7)}`}>
            <div className="mode-name">{MODE_NAMES[p.mode]}</div>
            <p className="hint">{p.line}</p>
            <div className="preview-sample">
              <span className="preview-clue">{p.sample}</span>
              <span className="chip" style={{ "--i": i } as React.CSSProperties}>{p.chip}</span>
            </div>
          </div>
        ))}
      </aside>
    </div>
  );
}

const PREVIEWS: { mode: Mode; line: string; sample: string; chip: string }[] = [
  { mode: "krillion", line: "Name something that fits. The rarer, the better.", sample: "Things in a fridge", chip: "pickles · Deep Cut" },
  { mode: "chainle", line: "Find the one word that links them all.", sample: "pepper + spicy", chip: "sauce · 1000" },
  { mode: "hotcold", line: "Find the secret word. Each guess says how close you are.", sample: "An animal", chip: "puppy · #3 hot" },
  { mode: "herd", line: "Say what everyone else will say.", sample: "A red fruit", chip: "apple · 6 of 8" },
  { mode: "ladder", line: "Change one letter at a time to reach the end word.", sample: "COLD → WARM", chip: "par 4" },
  { mode: "fakedef", line: "Fake a definition, then spot the real one.", sample: "gongoozler", chip: "fooled 3" },
];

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
