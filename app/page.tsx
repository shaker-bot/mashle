"use client";

import { useState } from "react";
import { CreateRoomForm } from "@/components/CreateRoomForm";
import { ModePicker } from "@/components/ModePicker";
import { RoundsStepper } from "@/components/RoundsStepper";
import { JoinForm } from "@/components/JoinForm";
import { TileField } from "@/components/TileField";
import { YdraBanner } from "@/components/ydrapoej/Banner";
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
      <YdraBanner />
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
  { mode: "krillion", how: "Name something that fits the clue. Rarer answers score more.", example: <>A mammal: <b>platypus</b> is a Deep Cut, worth 85.</> },
  { mode: "chainle", how: "Find one word that links all the clue words.", example: <>Salt and pepper: <b>seasoning</b> scores 1,000.</> },
  { mode: "hotcold", how: "Guess the secret word. You start with the category, the length, and a related word.", example: <>Food or drink, 7 letters: <b>waffle</b> is Burning when the secret word is pancake.</> },
  { mode: "herd", how: "Give the answer most of the room will give.", example: <>Name a red fruit: <b>apple</b> is the likely crowd pick.</> },
  { mode: "ladder", how: "Change one letter at a time to reach the end word.", example: <><b>Cold</b> to <b>warm</b> in four steps.</> },
  { mode: "fakedef", how: "Write a fake meaning for a rare word, then spot the real one.", example: <><b>Gongoozler</b>: a person who enjoys watching canal boats.</> },
];

function HostForm() {
  const [mode, setMode] = useState<Mode>("krillion");
  const [rounds, setRounds] = useState(DEFAULT_ROUNDS);
  return (
    <CreateRoomForm endpoint="/api/rooms" roomPath="/room" extra={{ mode, rounds }} className={`mode-${mode}`}>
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
    </CreateRoomForm>
  );
}
