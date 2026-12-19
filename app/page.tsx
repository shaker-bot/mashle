"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ModePicker } from "@/components/ModePicker";
import { RoundsStepper } from "@/components/RoundsStepper";
import { JoinForm } from "@/components/JoinForm";
import { TileField } from "@/components/TileField";
import { api, rememberName, rememberedName, saveSession } from "@/lib/client";
import { DEFAULT_ROUNDS, MODE_NAMES, type Mode } from "@/lib/game";

export default function Home() {
  const [tab, setTab] = useState<"join" | "host">("join");
  return (
    <>
      <section className="home-open">
        <div className="home-intro">
          <h1 className="home-title enter">Six word games for one room of friends.</h1>
          <p className="lede enter enter-1">
            {tab === "join"
              ? "Ask your host for the room code and password, then join here."
              : "Pick a game, set a password and send your friends the code."}
          </p>
        </div>
        <TileField />
        <div className="panel home-task enter enter-2">
          <div className="switch" role="tablist" aria-label="Join or host">
            <button role="tab" aria-selected={tab === "join"} aria-controls="home-task" onClick={() => setTab("join")}>
              Join a room
            </button>
            <button role="tab" aria-selected={tab === "host"} aria-controls="home-task" onClick={() => setTab("host")}>
              Host a room
            </button>
          </div>
          <div id="home-task" role="tabpanel">
            <div key={tab} className="enter">{tab === "join" ? <JoinForm /> : <HostForm />}</div>
          </div>
        </div>
      </section>
      <section className="games enter enter-3" aria-labelledby="games-title">
        <h2 id="games-title">The games</h2>
        <p className="hint">The host picks one game per room. Every game runs 6 to 10 rounds.</p>
        <ul className="game-list">
          {GAMES.map((g, i) => (
            <li key={g.mode} className={`game-row mode-${g.mode}`} style={{ "--i": i } as React.CSSProperties}>
              <span className="mode-name">{MODE_NAMES[g.mode]}</span>
              <span className="game-how">{g.how}</span>
              <span className="game-example">{g.example}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

const GAMES: { mode: Mode; how: string; example: React.ReactNode }[] = [
  { mode: "krillion", how: "Name something that fits the clue. Rarer answers score more.", example: <>A mammal: <b>platypus</b> is a Deep cut, worth 85.</> },
  { mode: "chainle", how: "Find one word that links all the clue words.", example: <>Salt and pepper: <b>seasoning</b> scores 1,000.</> },
  { mode: "hotcold", how: "Guess the secret word. Each guess shows how close you are.", example: <>An animal: <b>dog</b> ranks #1 when the secret word is cat.</> },
  { mode: "herd", how: "Give the answer most of the room will give.", example: <>Name a red fruit: <b>apple</b> is the likely crowd pick.</> },
  { mode: "ladder", how: "Change one letter at a time to reach the end word.", example: <><b>Cold</b> to <b>warm</b> in four steps.</> },
  { mode: "fakedef", how: "Write a fake meaning for a rare word, then spot the real one.", example: <><b>Gongoozler</b>: a person who enjoys watching canal boats.</> },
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
