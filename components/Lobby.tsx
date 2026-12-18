"use client";

import { useState } from "react";
import { ModePicker } from "./ModePicker";
import { RoundsStepper } from "./RoundsStepper";
import { Rules } from "./Rules";
import { api } from "@/lib/client";
import { MAX_PLAYERS, MODE_NAMES, type Mode } from "@/lib/game";
import type { RoomState } from "@/lib/rooms";

export function Lobby({ state, token, refresh, onLeft }: { state: RoomState; token: string; refresh: () => Promise<void>; onLeft: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const host = state.you.isHost;

  async function act(path: string, body: unknown = {}) {
    setBusy(true);
    setError("");
    try {
      await api(`/api/rooms/${state.code}/${path}`, { body, token });
      await refresh();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    const url = `${location.origin}/room/${state.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(`Copy this link: ${url}`);
    }
  }

  return (
    <div className={`mode-${state.mode}`}>
      <p className="eyebrow">Room code</p>
      <div className="row" style={{ justifyContent: "space-between", marginTop: 6 }}>
        <div className="room-code">{state.code}</div>
        <button type="button" className="btn btn-ghost btn-small" onClick={copyLink}>
          {copied ? "Link copied" : "Copy invite link"}
        </button>
      </div>
      <p className="hint" style={{ marginTop: 8 }}>Send the link or code, and tell people the password separately.</p>

      <div className="lobby-grid" style={{ marginTop: 32 }}>
        <div>
          <section className="panel">
            <div className="panel-head">
              <h2>How {MODE_NAMES[state.mode]} works</h2>
              <span className="eyebrow">{state.totalRounds} rounds</span>
            </div>
            <Rules mode={state.mode} />
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Settings</h2>
              {!host && <span className="hint">The host picks these</span>}
            </div>
            <div className="stack">
              <ModePicker value={state.mode} disabled={!host || busy} onChange={(m: Mode) => act("settings", { mode: m })} />
              <div className="row">
                <span className="label">Rounds</span>
                <RoundsStepper value={state.totalRounds} disabled={!host || busy} onChange={(n) => act("settings", { rounds: n })} />
              </div>
            </div>
          </section>
        </div>

        <div className="lobby-side">
          <section className="panel">
            <div className="panel-head">
              <h2>Players</h2>
              <span className="eyebrow">{state.players.length} of {MAX_PLAYERS}</span>
            </div>
            <ul className="players">
              {state.players.map((p) => (
                <li key={p.id}>
                  <span className={`dot ${p.online ? "" : "off"}`} title={p.online ? "Here" : "Away"} />
                  <span className="name">
                    {p.name} {p.id === state.you.id && <span className="you">(you)</span>}
                  </span>
                  {p.isHost && <span className="tag">Host</span>}
                  {host && p.id !== state.you.id && (
                    <button type="button" className="btn-link" disabled={busy} onClick={() => act("kick", { playerId: p.id })}>
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <div style={{ marginTop: 20 }}>
              {host ? (
                <>
                  <button type="button" className="btn btn-accent btn-block" disabled={busy || state.mode === "chainle"} onClick={() => act("start")}>
                    Start {MODE_NAMES[state.mode]}
                  </button>
                  {state.mode === "chainle" && <p className="hint" style={{ marginTop: 8 }}>Chainle rounds are still being built. Pick Krillion to play now.</p>}
                </>
              ) : (
                <p className="notice">Waiting for the host to start the game.</p>
              )}
            </div>
          </section>
          {error && <p className="error" role="alert" style={{ marginTop: 12 }}>{error}</p>}
          <div className="footer-actions">
            <button type="button" className="btn-link" onClick={async () => (await act("leave")) && onLeft()}>
              Leave room
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
