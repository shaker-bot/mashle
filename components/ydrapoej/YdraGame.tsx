"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar } from "../Avatar";
import { Confetti } from "../motion";
import { MAX_ANSWER, SECONDS, type GameView } from "@/lib/ydrapoej/game";
import type { YdraState } from "@/lib/ydrapoej/rooms";
import { YdraRules } from "./rules";
import { useServerNow, type Send } from "./useYdra";

interface Props {
  state: YdraState;
  game: GameView;
  send: Send;
}

const points = (n: number) => (n < 0 ? "−" : "") + Math.abs(n).toLocaleString("en-US");
const signed = (n: number) => (n >= 0 ? "+" : "−") + Math.abs(n).toLocaleString("en-US");

export function YdraGame(props: Props) {
  const { state, game } = props;
  const now = useServerNow(state.now);
  const names = new Map(state.players.map((p) => [p.id, p.name]));
  const nameOf = (id: string) => (id === state.you.id ? "You" : names.get(id) ?? "Someone who left");
  const inner = { ...props, now, nameOf };
  return (
    <div className="ydra">
      <div className="game-bar">
        <span className="eyebrow">
          {game.final ? "The Final" : `${game.title}${game.boardCount > 1 ? ` · Board ${game.boardNumber} of ${game.boardCount}` : ""}`}
        </span>
        <RulesSheet />
      </div>
      {game.step === "done" ? (
        <Finished {...inner} />
      ) : game.final ? (
        <Final {...inner} />
      ) : game.live ? (
        <LiveClue key={`${game.boardNumber}-${game.live.c}-${game.live.r}`} {...inner} />
      ) : (
        <BoardGrid key={game.boardNumber} {...inner} />
      )}
      {game.step !== "done" && <Scores state={state} game={game} />}
    </div>
  );
}

type Inner = Props & { now: number; nameOf: (id: string) => string };

/** Sends an action and keeps hold of any complaint. */
function useAct(send: Send) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const act = useCallback(
    async (type: string, input?: Record<string, unknown>) => {
      setBusy(true);
      setError((await send(type, input)) ?? "");
      setBusy(false);
    },
    [send],
  );
  return { act, busy, error };
}

function ErrorLine({ text }: { text: string }) {
  return text ? <p className="error" role="alert">{text}</p> : null;
}

function Timer({ endsAt, now, total }: { endsAt: number | null; now: number; total: number }) {
  if (endsAt === null) return null;
  const left = Math.max(0, (endsAt - now) / 1000);
  const shown = Math.min(total, Math.ceil(left));
  return (
    <div className="timer" aria-label={`${shown} seconds left`}>
      <div className="timer-track">
        <div className="timer-fill" style={{ width: `${Math.min(100, (left / total) * 100)}%` }} data-low={left <= 5} />
      </div>
      <span className="timer-num" data-low={left <= 5}>{shown}</span>
    </div>
  );
}

function BoardGrid({ state, game, send, now, nameOf }: Inner) {
  const { act, busy, error } = useAct(send);
  const mine = game.picker === state.you.id;
  const left = game.endsAt ? Math.max(0, Math.ceil((game.endsAt - now) / 1000)) : 0;
  return (
    <section aria-label="Board" className="enter">
      <p className="ydra-turn" role="status" data-mine={mine}>
        {mine ? "Your pick" : `${nameOf(game.picker)} is picking`}
        <span className="hint">{left}s</span>
      </p>
      <div className="ydra-grid">
        {game.categories.map((cat, c) => (
          <div key={cat.name} className="ydra-col">
            <h2 className="ydra-cat">{cat.name}</h2>
            {game.values.map((v, r) =>
              game.open[c][r] ? (
                <button key={r} type="button" className="ydra-cell" disabled={!mine || busy} aria-label={`${cat.name} for ${v}`} onClick={() => act("pick", { c, r })}>
                  {v}
                </button>
              ) : (
                <span key={r} className="ydra-cell ydra-cell-gone" aria-hidden />
              ),
            )}
          </div>
        ))}
      </div>
      <ErrorLine text={error} />
      {state.you.isHost && <SkipBoard last={game.boardNumber === game.boardCount} onSkip={() => act("skipBoard")} />}
    </section>
  );
}

/** Asks once more before dropping the rest of the board, since that can't be taken back. */
function SkipBoard({ last, onSkip }: { last: boolean; onSkip: () => void }) {
  const [sure, setSure] = useState(false);
  const target = last ? "the Final" : "the next board";
  return (
    <div className="ydra-skip">
      {sure ? (
        <>
          <span className="hint">Leave the rest of this board unplayed?</span>
          <button type="button" className="btn btn-ghost btn-small" onClick={onSkip}>Yes, go to {target}</button>
          <button type="button" className="btn-link" onClick={() => setSure(false)}>Keep playing</button>
        </>
      ) : (
        <button type="button" className="btn-link" onClick={() => setSure(true)}>Skip to {target}</button>
      )}
    </div>
  );
}

function LiveClue({ state, game, send, now, nameOf }: Inner) {
  const live = game.live!;
  const you = state.you.id;
  const buzz = useAct(send);
  const misses = live.attempts.filter((a) => !a.ok);
  const total = { clue: SECONDS.buzz, answer: live.daily ? SECONDS.dailyDouble : SECONDS.answer, wager: SECONDS.wager, result: 0 }[game.step as "clue" | "answer" | "wager" | "result"];
  return (
    <section className="ydra-card enter" aria-live="polite">
      <header className="ydra-card-head">
        <span>{live.category}</span>
        <span>{live.daily ? "Daily Double" : live.stake}{live.daily && game.step !== "wager" ? `, ${live.stake.toLocaleString("en-US")} at stake` : ""}</span>
      </header>
      {live.text ? (
        <p className="ydra-clue">
          {live.text}
          {live.note && <span className="ydra-note">{live.note}</span>}
        </p>
      ) : (
        <p className="ydra-clue ydra-double">Daily Double!</p>
      )}

      <div className="ydra-act">
        {game.step !== "result" && <Timer endsAt={game.endsAt} now={now} total={total} />}
        {game.step === "wager" &&
          (live.buzzed === you ? (
            <WagerForm min={5} max={game.maxWager} score={scoreOf(state)} send={send} expired={now >= (game.endsAt ?? Infinity)} />
          ) : (
            <p className="notice waiting">{nameOf(live.buzzed!)} found it and is choosing a bet</p>
          ))}
        {game.step === "clue" && (
          <>
            {misses.map((a) => (
              <p key={a.player} className="ydra-miss">
                {nameOf(a.player)}: {a.raw ? <s>{a.raw}</s> : "ran out of time"} <b>{signed(a.delta)}</b>
              </p>
            ))}
            <Buzzer open={now >= live.openAt} tried={live.attempts.some((a) => a.player === you)} busy={buzz.busy} onBuzz={() => buzz.act("buzz")} />
            <ErrorLine text={buzz.error} />
          </>
        )}
        {game.step === "answer" &&
          (live.buzzed === you ? (
            <AnswerBox send={send} expired={now >= (game.endsAt ?? Infinity)} />
          ) : (
            <p className="notice waiting">{nameOf(live.buzzed!)} {live.daily ? "is answering" : "buzzed in first"}</p>
          ))}
        {game.step === "result" && <Result state={state} game={game} send={send} nameOf={nameOf} now={now} />}
      </div>
    </section>
  );
}

const scoreOf = (state: YdraState) => state.players.find((p) => p.id === state.you.id)?.score ?? 0;

function Buzzer({ open, tried, busy, onBuzz }: { open: boolean; tried: boolean; busy: boolean; onBuzz: () => void }) {
  const ready = open && !tried && !busy;
  useEffect(() => {
    if (!ready) return;
    const press = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.repeat || (e.target instanceof HTMLElement && e.target.closest("button, a, input, dialog"))) return;
      e.preventDefault();
      onBuzz();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [ready, onBuzz]);
  if (tried) return <p className="notice waiting">You've had your try. The others can still buzz</p>;
  return (
    // Fires on press rather than release: this is a race.
    <button type="button" className="ydra-buzzer" data-open={open} aria-disabled={!ready} onPointerDown={() => ready && onBuzz()} onKeyDown={(e) => ready && !e.repeat && (e.key === "Enter" || e.key === " ") && onBuzz()}>
      {busy ? "Buzzing…" : open ? "Buzz!" : "Get ready"}
    </button>
  );
}

/** A text box that sends whatever has been typed when time runs out. */
function AnswerBox({ send, expired }: { send: Send; expired: boolean }) {
  const [value, setValue] = useState("");
  const { act, busy, error } = useAct(send);
  const sent = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  useEffect(() => {
    if (!expired || sent.current || !value.trim()) return;
    sent.current = true;
    act("answer", { text: value });
  }, [expired, value, act]);
  return (
    <>
      <form
        className="answer-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!value.trim() || busy) return;
          sent.current = true;
          act("answer", { text: value });
        }}
      >
        <input ref={input} type="text" value={value} maxLength={MAX_ANSWER} placeholder="What is…" aria-label="Your answer" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="send" onChange={(e) => setValue(e.target.value)} />
        <button className="btn btn-accent" disabled={busy || !value.trim()}>{busy ? <span className="spinner" aria-label="Sending" /> : "Answer"}</button>
      </form>
      <ErrorLine text={error} />
    </>
  );
}

function WagerForm({ min, max, score, send, expired }: { min: number; max: number; score: number; send: Send; expired: boolean }) {
  const [value, setValue] = useState("");
  const { act, busy, error } = useAct(send);
  const sent = useRef(false);
  const amount = Number(value);
  const ok = value !== "" && Number.isInteger(amount) && amount >= min && amount <= max;
  useEffect(() => {
    if (!expired || sent.current || !ok) return;
    sent.current = true;
    act("wager", { amount });
  }, [expired, ok, amount, act]);
  const quick = [...new Set([Math.max(min, Math.round(max / 4)), Math.round(max / 2), max])];
  return (
    <>
      <form className="answer-form" onSubmit={(e) => { e.preventDefault(); if (ok && !busy) act("wager", { amount }); }}>
        <input type="text" inputMode="numeric" value={value} placeholder={`${min} to ${max.toLocaleString("en-US")}`} aria-label="Your bet" autoComplete="off" autoFocus onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 7))} />
        <button className="btn btn-accent" disabled={!ok || busy}>Bet</button>
      </form>
      <div className="row ydra-quick">
        {quick.map((q) => (
          <button key={q} type="button" className="btn btn-ghost btn-small" onClick={() => setValue(String(q))}>
            {q === max ? `All in: ${q.toLocaleString("en-US")}` : q.toLocaleString("en-US")}
          </button>
        ))}
        <span className="hint">You have {points(score)}.</span>
      </div>
      <ErrorLine text={error} />
    </>
  );
}

function Result({ state, game, send, nameOf, now }: Inner) {
  const live = game.live!;
  const { act, busy, error } = useAct(send);
  const canMove = state.you.isHost || game.picker === state.you.id;
  return (
    <>
      <p className="best-link">
        The answer: <strong>{live.answer}</strong>
      </p>
      <Attempts
        rows={live.attempts}
        empty={live.daily ? "" : "Nobody buzzed in."}
        nameOf={nameOf}
        onAccept={state.you.isHost ? (player) => act("accept", { player }) : undefined}
        busy={busy}
      />
      <ErrorLine text={error} />
      <div className="footer-actions" style={{ marginTop: 18 }}>
        <span className="hint">Back to the board in {Math.max(0, Math.ceil(((game.endsAt ?? now) - now) / 1000))}s</span>
        {canMove && <button type="button" className="btn btn-ghost btn-small" disabled={busy} onClick={() => act("next")}>Continue</button>}
      </div>
    </>
  );
}

function Attempts({ rows, empty, nameOf, onAccept, busy }: { rows: { player: string; raw: string; ok: boolean; delta: number }[]; empty: string; nameOf: (id: string) => string; onAccept?: (player: string) => void; busy: boolean }) {
  if (rows.length === 0) return empty ? <p className="hint" style={{ marginTop: 14 }}>{empty}</p> : null;
  return (
    <ul className="ydra-attempts">
      {rows.map((a) => (
        <li key={a.player}>
          <span className="who">{nameOf(a.player)}</span>
          <span className="what">
            {a.raw ? a.ok ? a.raw : <s>{a.raw}</s> : <span className="hint">No answer</span>}
            {onAccept && !a.ok && a.raw && (
              <button type="button" className="btn-link" disabled={busy} onClick={() => onAccept(a.player)}>Count it as right</button>
            )}
          </span>
          <b data-ok={a.ok}>{signed(a.delta)}</b>
        </li>
      ))}
    </ul>
  );
}

function Final({ state, game, send, now }: Inner) {
  const final = game.final!;
  const betting = game.step === "finalWager";
  const expired = now >= (game.endsAt ?? Infinity);
  return (
    <section className="ydra-card enter" key={game.step}>
      <header className="ydra-card-head">
        <span>{betting ? "The category" : final.category}</span>
        <span>{betting ? "Place your bet" : `Your bet: ${(final.you.wager ?? 0).toLocaleString("en-US")}`}</span>
      </header>
      <p className={betting ? "ydra-clue ydra-double" : "ydra-clue"}>{betting ? final.category : final.text}</p>
      <div className="ydra-act">
        <Timer endsAt={game.endsAt} now={now} total={betting ? SECONDS.finalWager : SECONDS.finalAnswer} />
        {betting ? (
          final.you.wager === undefined ? (
            <WagerForm min={0} max={game.maxWager} score={scoreOf(state)} send={send} expired={expired} />
          ) : (
            <p className="notice waiting">You bet {final.you.wager.toLocaleString("en-US")}. Waiting for the others</p>
          )
        ) : final.you.raw === undefined ? (
          <AnswerBox send={send} expired={expired} />
        ) : (
          <p className="notice waiting">Your answer: {final.you.raw}. Waiting for the others</p>
        )}
      </div>
    </section>
  );
}

function Scores({ state, game }: { state: YdraState; game: GameView }) {
  const busyIds = new Set(game.final ? game.final.inIds : game.live?.buzzed ? [game.live.buzzed] : game.step === "pick" ? [game.picker] : []);
  const label = game.final ? "Done" : game.step === "pick" ? "Picking" : game.step === "wager" ? "Betting" : "Answering";
  return (
    <ul className="ydra-scores" aria-label="Scores">
      {state.players.map((p) => (
        <li key={p.id} data-on={busyIds.has(p.id)} data-you={p.id === state.you.id}>
          <Avatar name={p.name} size="sm" />
          <span className="who">{p.name}</span>
          <b data-neg={p.score < 0}>{points(p.score)}</b>
          <span className="hint">{busyIds.has(p.id) ? label : p.online ? "" : "Away"}</span>
        </li>
      ))}
    </ul>
  );
}

function Finished({ state, game, send, nameOf }: Inner) {
  const { act, busy, error } = useAct(send);
  const final = game.final!;
  const ranked = [...state.players].sort((a, b) => b.score - a.score);
  const winners = ranked.filter((p) => p.score === ranked[0].score);
  return (
    <div className="round">
      <Confetti />
      <div className="stage winner enter">
        <p className="eyebrow">{winners.length > 1 ? "It's a tie" : "Winner"}</p>
        <h1 className="clue">{winners.map((p) => p.name).join(" & ")}</h1>
        <p className="hint">{points(ranked[0].score)} points</p>
      </div>
      <section className="standings">
        <ol>
          {ranked.map((p, i) => (
            <li key={p.id} className={p.id === state.you.id ? "me" : ""} data-place={ranked.findIndex((q) => q.score === p.score) + 1} style={{ "--i": i } as React.CSSProperties}>
              <span className="place">{ranked.findIndex((q) => q.score === p.score) + 1}</span>
              <Avatar name={p.name} size="sm" />
              <span className="who">{p.name}</span>
              <span className="pts">{points(p.score)}</span>
            </li>
          ))}
        </ol>
      </section>
      <section className="panel" style={{ marginTop: 20 }}>
        <p className="eyebrow">{final.category}</p>
        <p style={{ margin: "6px 0 14px" }}>{final.text}</p>
        <p className="best-link">The answer: <strong>{final.answer}</strong></p>
        <Attempts
          rows={final.results.map((r) => ({ ...r, delta: r.ok ? r.wager : -r.wager }))}
          empty=""
          nameOf={nameOf}
          busy={busy}
          onAccept={state.you.isHost ? (player) => act("accept", { player }) : undefined}
        />
      </section>
      <ErrorLine text={error} />
      <div className="footer-actions">
        {state.you.isHost ? (
          <button type="button" className="btn btn-accent" disabled={busy} onClick={() => act("again")}>Back to the lobby for another game</button>
        ) : (
          <p className="notice">The host can start another game.</p>
        )}
        <a href="/" className="btn-link">All games</a>
      </div>
    </div>
  );
}

function RulesSheet() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="btn btn-ghost btn-small" onClick={() => ref.current?.showModal()}>Rules</button>
      <dialog ref={ref} className="sheet" onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="panel-head">
          <h2>How Ydrapoej works</h2>
          <button type="button" className="btn-link" onClick={() => ref.current?.close()}>Close</button>
        </div>
        <YdraRules />
      </dialog>
    </>
  );
}
