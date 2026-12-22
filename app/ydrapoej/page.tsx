"use client";

import { useState } from "react";
import { CreateRoomForm } from "@/components/CreateRoomForm";
import { JoinForm } from "@/components/JoinForm";
import { YdraTiles } from "@/components/ydrapoej/Banner";
import { YdraRules } from "@/components/ydrapoej/rules";

export default function YdrapoejHome() {
  const [tab, setTab] = useState<"join" | "host">("host");
  return (
    <>
      <div className="ydra-hero enter">
        <h1 className="ydra-hero-title">
          <span className="sr-only">Ydrapoej</span>
          <YdraTiles />
        </h1>
        <p className="lede">Pick a clue, beat your friends to the buzzer, and bet it all on the last one.</p>
      </div>
      <div className="lobby-grid">
        <section className="panel enter enter-1">
          <div className="switch" role="tablist" aria-label="Join or host">
            <button role="tab" aria-selected={tab === "host"} aria-controls="ydra-task" onClick={() => setTab("host")}>
              Host a room
            </button>
            <button role="tab" aria-selected={tab === "join"} aria-controls="ydra-task" onClick={() => setTab("join")}>
              Join a room
            </button>
          </div>
          <div id="ydra-task" role="tabpanel">
            {tab === "join" ? <JoinForm kind="ydrapoej" /> : <CreateRoomForm endpoint="/api/ydrapoej" roomPath="/ydrapoej" />}
          </div>
        </section>
        <section className="panel panel-accent enter enter-2">
          <div className="panel-head">
            <h2>How it works</h2>
          </div>
          <YdraRules />
        </section>
      </div>
    </>
  );
}
