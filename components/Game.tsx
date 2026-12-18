"use client";

import { useEffect, useRef, useState } from "react";
import { RulesButton } from "./Rules";
import { useCountdown } from "./useCountdown";
import { api } from "@/lib/client";
import { MODE_NAMES, SECONDS_PER_ROUND } from "@/lib/game";
import type { RoomState } from "@/lib/rooms";

interface Props {
  state: RoomState;
  token: string;
  refresh: () => Promise<void>;
}

export function Game(props: Props) {
  const { state } = props;
  return (
    <div className={`mode-${state.mode}`}>
      <div className="game-bar">
        <span className="eyebrow">
          {MODE_NAMES[state.mode]} · {state.phase === "finished" ? "Final scores" : `Round ${state.currentRound} of ${state.totalRounds}`}
        </span>
        <RulesButton mode={state.mode} />
      </div>
      {state.phase === "playing" && state.round && <PlayingRound key={state.round.number} {...props} />}
      {state.phase === "reveal" && state.reveal && <Reveal {...props} />}
      {state.phase === "finished" && <Finished {...props} />}
    </div>
  );
}

function Timer({ state }: { state: RoomState }) {
  const left = useCountdown(state.phaseEndsAt, state.serverNow);
  const total = SECONDS_PER_ROUND[state.mode];
  if (left === null) return null;
  const shown = Math.min(total, Math.ceil(left));
  return (
    <div className="timer" aria-label={`${shown} seconds left`}>
      <div className="timer-track">
        <div className="timer-fill" style={{ width: `${Math.min(100, (left / total) * 100)}%` }} data-low={left <= 10} />
      </div>
      <span className="timer-num" data-low={left <= 10}>{shown}</span>
    </div>
  );
}

function PlayingRound({ state, token, refresh }: Props) {
  const round = state.round!;
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const locked = round.yourAnswer !== null;

  useEffect(() => {
    if (!locked) input.current?.focus();
  }, [locked]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim()) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/rooms/${state.code}/answer`, { body: { round: round.number, answer: value }, token });
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const answered = new Set(round.answeredIds);
  return (
    <div className="round">
      <Timer state={state} />
      <Prompt prompt={round.prompt} />
      {locked ? (
        <div className="locked">
          <span className="eyebrow">Your answer</span>
          <div className="locked-answer">{round.yourAnswer}</div>
          <p className="hint">Locked in. Waiting for the others or the timer.</p>
        </div>
      ) : (
        <form className="answer-form" onSubmit={submit}>
          <input
            ref={input}
            type="text"
            value={value}
            maxLength={60}
            placeholder={state.mode === "chainle" ? "One word" : "Your answer"}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            aria-label="Your answer"
            onChange={(e) => setValue(e.target.value)}
          />
          <button className="btn btn-accent" disabled={busy || !value.trim()}>
            Submit
          </button>
        </form>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <ul className="answered" aria-label="Who has answered">
        {state.players.map((p) => (
          <li key={p.id} data-done={answered.has(p.id)}>
            <span className="dot" />
            {p.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

const TIER_CLASS = ["", "t1", "t2", "t3", "t4", "t5"];
const VERDICTS: Record<string, string> = { clue: "Uses a clue word", far: "Too far off", invalid: "Not one word" };

function Prompt({ prompt, small }: { prompt: Record<string, unknown>; small?: boolean }) {
  if (Array.isArray(prompt.clues)) {
    const clues = prompt.clues as string[];
    return (
      <div className={small ? "chain chain-small" : "chain"}>
        <p className="eyebrow">{String(prompt.label ?? "")}</p>
        <div className="chain-words">
          {clues.map((c, i) => (
            <span key={c} className="chain-item">
              {i > 0 && <span className="chain-plus" aria-hidden>+</span>}
              <span className="chain-word">{c}</span>
            </span>
          ))}
        </div>
      </div>
    );
  }
  return (
    <>
      {small && <p className="eyebrow">The clue was</p>}
      <h1 className={small ? "clue clue-small" : "clue"}>{String(prompt.clue ?? "")}</h1>
    </>
  );
}

function Reveal({ state, token, refresh }: Props) {
  const reveal = state.reveal!;
  const left = useCountdown(state.phaseEndsAt, state.serverNow);
  const names = new Map(state.players.map((p) => [p.id, p.name]));
  const results = [...reveal.results].sort((a, b) => b.points - a.points);
  const rare = (reveal.extra.rare as { answer: string; tier: number }[] | undefined) ?? [];
  const best = reveal.extra.best as string | undefined;
  const top = (reveal.extra.top as { word: string; points: number }[] | undefined) ?? [];
  const last = state.currentRound >= state.totalRounds;

  return (
    <div className="round">
      <Prompt prompt={reveal.prompt} small />
      <ul className="results">
        {results.map((r) => {
          const d = r.detail as { answer?: string; tier?: number; tierName?: string; tierPoints?: number; bonus?: number; invalid?: boolean; verdict?: string };
          if (state.mode === "chainle") {
            return (
              <li key={r.playerId} className={r.playerId === state.you.id ? "me" : ""}>
                <span className="who">{names.get(r.playerId) ?? "Someone"}</span>
                <span className="what">
                  {r.raw ? <span className={r.points ? "" : "struck"}>{r.raw}</span> : <span className="hint">No answer</span>}
                  {d.verdict && VERDICTS[d.verdict] && <span className="tier t0">{VERDICTS[d.verdict]}</span>}
                </span>
                <span className="pts">{r.points}</span>
                {r.raw && <span className="meter" style={{ width: `${r.points / 10}%` }} />}
              </li>
            );
          }
          return (
            <li key={r.playerId} className={r.playerId === state.you.id ? "me" : ""}>
              <span className="who">{names.get(r.playerId) ?? "Someone"}</span>
              <span className="what">
                {r.raw ? <span className={d.answer ? "" : "struck"}>{r.raw}</span> : <span className="hint">No answer</span>}
                {d.tierName && <span className={`tier ${TIER_CLASS[d.tier ?? 0]}`}>{d.tierName}</span>}
                {d.invalid && <span className="tier t0">Not accepted</span>}
                {!!d.bonus && <span className="bonus">+{d.bonus} room bonus</span>}
              </span>
              <span className="pts">{r.points}</span>
            </li>
          );
        })}
      </ul>
      {best && (
        <p className="best-link">
          Best link: <strong>{best}</strong>
          {top.length > 1 && <span className="hint"> · also strong: {top.filter((t) => t.word !== best).slice(0, 4).map((t) => t.word).join(", ")}</span>}
        </p>
      )}
      {rare.length > 0 && (
        <p className="hint" style={{ marginTop: 16 }}>
          Rare answers nobody tried: {rare.map((x) => x.answer).join(", ")}
        </p>
      )}
      <Standings state={state} compact />
      <div className="footer-actions">
        <span className="hint">{left !== null && `${last ? "Final scores" : "Next round"} in ${Math.ceil(left)}s`}</span>
        {state.you.isHost && (
          <button type="button" className="btn btn-ghost btn-small" onClick={() => api(`/api/rooms/${state.code}/next`, { body: {}, token }).then(refresh)}>
            {last ? "Show final scores" : "Next round now"}
          </button>
        )}
      </div>
    </div>
  );
}

function Standings({ state, compact }: { state: RoomState; compact?: boolean }) {
  const sorted = [...state.players].sort((a, b) => b.score - a.score);
  let place = 0;
  let prev = -1;
  return (
    <section className={compact ? "standings compact" : "standings"}>
      {compact && <h3>Scores</h3>}
      <ol>
        {sorted.map((p, i) => {
          if (p.score !== prev) place = i + 1;
          prev = p.score;
          return (
            <li key={p.id} className={p.id === state.you.id ? "me" : ""}>
              <span className="place">{place}</span>
              <span className="who">{p.name}</span>
              <span className="pts">{p.score.toLocaleString()}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Finished({ state, token, refresh }: Props) {
  const top = Math.max(...state.players.map((p) => p.score));
  const winners = state.players.filter((p) => p.score === top).map((p) => p.name);
  return (
    <div className="round">
      <p className="eyebrow">Winner</p>
      <h1 className="clue">{winners.join(" & ")}</h1>
      <p className="hint" style={{ marginBottom: 24 }}>{top.toLocaleString()} points</p>
      <Standings state={state} />
      <div className="footer-actions">
        {state.you.isHost ? (
          <button type="button" className="btn btn-accent" onClick={() => api(`/api/rooms/${state.code}/lobby`, { body: {}, token }).then(refresh)}>
            Back to lobby for another game
          </button>
        ) : (
          <p className="notice">The host can start another game from the lobby.</p>
        )}
      </div>
    </div>
  );
}
