"use client";

import { useRef } from "react";
import { RulesButton } from "./Rules";
import { useCountdown } from "./useCountdown";
import { Avatar } from "./Avatar";
import { Confetti, CountUp } from "./motion";
import { useCalmBackdrop } from "./Backdrop";
import { api } from "@/lib/client";
import { MODE_META, MODE_NAMES } from "@/lib/game";
import { MODE_UI } from "./modes";
import { AnswerForm } from "./modes/common";
import type { RoomState } from "@/lib/rooms";

interface Props {
  state: RoomState;
  token: string;
  refresh: () => Promise<void>;
}

export function Game(props: Props) {
  const { state } = props;
  useCalmBackdrop();
  return (
    <div className={`mode-${state.mode}`}>
      <div className="game-bar round">
        <div>
          <span className="eyebrow">
            {MODE_NAMES[state.mode]} · {state.phase === "finished" ? "Final scores" : `Round ${state.currentRound} of ${state.totalRounds}`}
          </span>
          <div className="round-pips" aria-hidden>
            {Array.from({ length: state.totalRounds }, (_, i) => (
              <span
                key={i}
                data-state={state.phase === "finished" || i + 1 < state.currentRound ? "done" : i + 1 === state.currentRound ? "now" : "todo"}
              />
            ))}
          </div>
        </div>
        <RulesButton mode={state.mode} />
      </div>
      {state.phase === "playing" && state.round && <PlayingRound key={state.round.number} {...props} />}
      {state.phase === "reveal" && state.reveal && <Reveal key={state.reveal.number} {...props} />}
      {state.phase === "finished" && <Finished {...props} />}
    </div>
  );
}

function Timer({ state }: { state: RoomState }) {
  const left = useCountdown(state.phaseEndsAt, state.serverNow);
  const total = state.round?.stageSeconds ?? MODE_META[state.mode].stages[0];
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

function PlayingRound(props: Props) {
  const { state } = props;
  const round = state.round!;
  const ui = MODE_UI[state.mode];
  const ModePrompt = ui?.Prompt;
  const answered = new Set(round.answeredIds);
  return (
    <div className="round">
      <div className="stage enter">
        <Timer key={round.stage} state={state} />
        {ModePrompt ? <ModePrompt prompt={round.prompt} state={state} /> : <Prompt prompt={round.prompt} />}
        {ui?.Play ? <ui.Play {...props} /> : <AnswerForm {...props} />}
      </div>
      <div className="answered-head enter enter-2">
        <span className="eyebrow">{ui?.doneLabel?.(round.stage) ?? "Answers in"}</span>
        <span className="hint">{answered.size} of {state.players.length}</span>
      </div>
      <ul className="answered enter enter-2" aria-label="Who's done">
        {state.players.map((p) => (
          <li key={p.id} data-done={answered.has(p.id)}>
            <Avatar name={p.name} size="sm" />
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
            <span key={c} className="chain-item" style={{ "--i": i } as React.CSSProperties}>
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
  const ui = MODE_UI[state.mode];
  const ModePrompt = ui?.Prompt;

  return (
    <div className="round">
      <div className="stage enter">
        {ModePrompt ? <ModePrompt prompt={reveal.prompt} small state={state} /> : <Prompt prompt={reveal.prompt} small />}
        {ui?.RevealBody ? <ui.RevealBody reveal={reveal} state={state} /> : (
        <ul className="results">
          {results.map((r, i) => {
            const rowStyle = { "--i": i } as React.CSSProperties;
            const d = r.detail as { answer?: string; tier?: number; tierName?: string; tierPoints?: number; bonus?: number; invalid?: boolean; verdict?: string };
            if (ui) {
              return (
                <li key={r.playerId} className={r.playerId === state.you.id ? "me" : ""} style={rowStyle}>
                  <Avatar name={names.get(r.playerId) ?? "?"} />
                  <span className="who">{names.get(r.playerId) ?? "Someone"}</span>
                  <span className="what">
                    {ui.ResultWhat ? <ui.ResultWhat result={r} state={state} /> : r.raw ? r.raw : <span className="hint">No answer</span>}
                  </span>
                  <span className="pts"><CountUp value={r.points} delay={i * 90 + 300} format /></span>
                </li>
              );
            }
            if (state.mode === "chainle") {
              return (
                <li key={r.playerId} className={r.playerId === state.you.id ? "me" : ""} style={rowStyle}>
                  <Avatar name={names.get(r.playerId) ?? "?"} />
                  <span className="who">{names.get(r.playerId) ?? "Someone"}</span>
                  <span className="what">
                    {r.raw ? <span className={r.points ? "" : "struck"}>{r.raw}</span> : <span className="hint">No answer</span>}
                    {d.verdict && VERDICTS[d.verdict] && <span className="tier t0">{VERDICTS[d.verdict]}</span>}
                  </span>
                  <span className="pts"><CountUp value={r.points} delay={i * 90 + 300} format /></span>
                  {r.raw && <span className="meter" style={{ width: `${r.points / 10}%` }} />}
                </li>
              );
            }
            return (
              <li key={r.playerId} className={r.playerId === state.you.id ? "me" : ""} style={rowStyle}>
                <Avatar name={names.get(r.playerId) ?? "?"} />
                <span className="who">{names.get(r.playerId) ?? "Someone"}</span>
                <span className="what">
                  {r.raw ? <span className={d.answer ? "" : "struck"}>{r.raw}</span> : <span className="hint">No answer</span>}
                  {d.tierName && <span className={`tier ${TIER_CLASS[d.tier ?? 0]}`}>{d.tierName}</span>}
                  {d.invalid && <span className="tier t0">Not accepted</span>}
                  {!!d.bonus && <span className="bonus">+{d.bonus} room bonus</span>}
                </span>
                <span className="pts"><CountUp value={r.points} delay={i * 90 + 300} format /></span>
              </li>
            );
          })}
        </ul>
        )}
        {ui?.RevealExtra && <ui.RevealExtra reveal={reveal} state={state} />}
        {best && (
          <p className="best-link">
            Best link: <strong>{best}</strong>
            {top.length > 1 && <span className="hint"> · also strong: {top.filter((t) => t.word !== best).slice(0, 4).map((t) => t.word).join(", ")}</span>}
          </p>
        )}
        {rare.length > 0 && (
          <p className="hint rare-list">
            Rare answers nobody tried: {rare.map((x) => x.answer).join(", ")}
          </p>
        )}
      </div>
      <Standings state={state} compact />
      <div className="footer-actions">
        <NextIn left={left} label={last ? "Final scores" : "Next round"} />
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
            <li key={p.id} className={p.id === state.you.id ? "me" : ""} data-place={place} style={{ "--i": i } as React.CSSProperties}>
              <span className="place">{place}</span>
              <Avatar name={p.name} size="sm" />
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
      <Confetti />
      <div className="stage winner enter">
        <div className="trophy" aria-hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M8 4h8v5a4 4 0 0 1-8 0V4z" />
            <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7M10 17h4" />
          </svg>
        </div>
        <p className="eyebrow">{winners.length > 1 ? "It's a tie" : "Winner"}</p>
        <h1 className="clue">{winners.join(" & ")}</h1>
        <p className="hint"><CountUp value={top} delay={400} format /> points</p>
      </div>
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

/** "Next round in 12s" with a small ring that empties as the reveal runs out. */
function NextIn({ left, label }: { left: number | null; label: string }) {
  const total = useRef(0);
  if (left === null) return <span />;
  total.current = Math.max(total.current, left);
  const r = 9;
  const c = 2 * Math.PI * r;
  const frac = total.current ? left / total.current : 0;
  return (
    <span className="next-bar hint">
      <svg className="next-ring" viewBox="0 0 22 22" aria-hidden>
        <circle className="bg" cx="11" cy="11" r={r} />
        <circle className="fg" cx="11" cy="11" r={r} strokeDasharray={c} strokeDashoffset={c * (1 - frac)} />
      </svg>
      {label} in {Math.ceil(left)}s
    </span>
  );
}
