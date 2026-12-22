"use client";

import { useEffect, useState } from "react";
import { Avatar } from "../Avatar";
import { RoomCode } from "../RoomCode";
import { api } from "@/lib/client";
import { MAX_PLAYERS } from "@/lib/game";
import type { BoardInfo, YdraState } from "@/lib/ydrapoej/rooms";
import { YdraRules } from "./rules";
import type { Send } from "./useYdra";

const LENGTHS = [
  { boards: 1, name: "One board", about: "30 clues and a Final, about 15 minutes" },
  { boards: 2, name: "Two boards", about: "Double values on the second, about 30 minutes" },
];
const KINDS = [
  { kind: "show", heading: "From past shows" },
  { kind: "original", heading: "Originals" },
] as const;

export function YdraLobby({ state, token, send, refresh, onLeft }: { state: YdraState; token: string; send: Send; refresh: () => Promise<void>; onLeft: () => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [boards, setBoards] = useState<BoardInfo[] | null>(null);
  const host = state.you.isHost;
  const { settings } = state;

  const loadBoards = () => api<BoardInfo[]>(`/api/ydrapoej/${state.code}/boards`, { token }).then(setBoards).catch((e) => setError((e as Error).message));
  useEffect(() => {
    if (host) loadBoards();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host]);

  async function act(type: string, input?: Record<string, unknown>) {
    setBusy(true);
    setError((await send(type, input)) ?? "");
    setBusy(false);
  }

  /** Leaving and removing players are shared with the word-game rooms. */
  async function roomAct(path: "leave" | "kick", body: unknown = {}) {
    setBusy(true);
    setError("");
    try {
      await api(`/api/rooms/${state.code}/${path}`, { body, token });
      if (path === "leave") onLeft();
      else await refresh();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function copyLink() {
    const url = `${location.origin}/ydrapoej/${state.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(`Copy this link: ${url}`);
    }
  }

  function toggle(id: string) {
    const picks = settings.picks.includes(id)
      ? settings.picks.filter((p) => p !== id)
      : [...settings.picks, id].slice(-settings.boards);
    act("settings", { ...settings, picks });
  }

  const random = settings.boards - settings.picks.length;
  const plan = [...state.pickTitles, ...(random ? [random === 1 ? "one surprise board" : `${random} surprise boards`] : [])].join(", then ");

  return (
    <>
      <div className="enter">
        <p className="eyebrow">Ydrapoej room code</p>
        <div className="room-head">
          <RoomCode code={state.code} />
          <button type="button" className="btn btn-ghost btn-small" onClick={copyLink}>
            {copied ? "✓ Link copied" : "Copy invite link"}
          </button>
        </div>
        <p className="hint" style={{ marginTop: 10 }}>Send the link or code, and tell people the password separately.</p>
      </div>

      <div className="lobby-grid" style={{ marginTop: 28 }}>
        <div className="enter enter-2">
          <section className="panel">
            <div className="panel-head">
              <h2>The game</h2>
              {!host && <span className="hint">The host picks this</span>}
            </div>
            <div className="ydra-lengths" role="radiogroup" aria-label="Game length">
              {LENGTHS.map((l) => (
                <button
                  key={l.boards}
                  type="button"
                  role="radio"
                  className="ydra-choice"
                  aria-checked={settings.boards === l.boards}
                  disabled={!host || busy}
                  onClick={() => act("settings", { boards: l.boards, picks: settings.picks.slice(0, l.boards) })}
                >
                  <strong>{l.name}</strong>
                  <span className="hint">{l.about}</span>
                </button>
              ))}
            </div>
            <p className="notice" style={{ marginTop: 16 }}>Playing: {plan}</p>
            {host && boards && (
              <div className="ydra-boards">
                <p className="hint">Pick a board, or leave it to chance. Surprise boards are ones nobody has played yet.</p>
                {KINDS.map(({ kind, heading }) => (
                  <section key={kind}>
                    <h3>{heading}</h3>
                    <div className="ydra-board-list">
                      {boards.filter((b) => b.kind === kind).map((b) => (
                        <button key={b.id} type="button" className="ydra-choice" aria-pressed={settings.picks.includes(b.id)} disabled={busy} onClick={() => toggle(b.id)}>
                          <span className="ydra-choice-head">
                            <strong>{b.title}</strong>
                            {b.played && <span className="hint">Played</span>}
                          </span>
                          <span className="hint">{b.blurb}</span>
                          <span className="ydra-cats">{b.categories.join(", ")}</span>
                        </button>
                      ))}
                    </div>
                  </section>
                ))}
                {boards.some((b) => b.played) && (
                  <button type="button" className="btn-link" disabled={busy} onClick={() => act("forgetPlayed").then(loadBoards)}>
                    Clear the “Played” marks
                  </button>
                )}
              </div>
            )}
          </section>
          <section className="panel panel-accent">
            <div className="panel-head">
              <h2>How it works</h2>
            </div>
            <YdraRules />
          </section>
        </div>

        <div className="lobby-side enter enter-1">
          <section className="panel">
            <div className="panel-head">
              <h2>Players</h2>
              <span className="eyebrow">{state.players.length} of {MAX_PLAYERS}</span>
            </div>
            <ul className="players">
              {state.players.map((p) => (
                <li key={p.id}>
                  <span className="avatar-wrap" title={p.online ? "Here" : "Away"}>
                    <Avatar name={p.name} />
                    <span className={`dot ${p.online ? "live" : "off"}`} />
                  </span>
                  <span className="name">
                    {p.name} {p.id === state.you.id && <span className="you">(you)</span>}
                  </span>
                  {p.isHost && <span className="tag">Host</span>}
                  {host && p.id !== state.you.id && (
                    <button type="button" className="btn-link" disabled={busy} onClick={() => roomAct("kick", { playerId: p.id })}>
                      Remove
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <div style={{ marginTop: 20 }}>
              {host ? (
                <button type="button" className="btn btn-accent btn-block btn-big" disabled={busy} onClick={() => act("start")}>
                  Start Ydrapoej
                </button>
              ) : (
                <p className="notice waiting">Waiting for the host to start the game</p>
              )}
            </div>
          </section>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="footer-actions" style={{ marginTop: 4 }}>
            <button type="button" className="btn-link" onClick={() => roomAct("leave")}>
              Leave room
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
