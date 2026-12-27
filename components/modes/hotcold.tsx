"use client";

import { useEffect, useRef, useState } from "react";
import { MODE_META } from "@/lib/game";
import { sendMove } from "./actions";
import { LockedIn } from "./common";
import type { ModeProps, ModeUI } from "./types";

interface Guess {
  word: string;
  /** 0 for a hit, 1 to 1,000, or null for cold. */
  rank: number | null;
  hit: boolean;
}

const HINT_MOVE = "__hint__";
const FALLBACK_GUESSES = 12;

/** 0 (cold) to 100 (found it), on a log scale so #1, #10, #100 and #1,000 are evenly spaced. */
function heat(g: { rank: number | null; hit?: boolean }): number {
  if (g.hit || g.rank === 0) return 100;
  if (g.rank === null) return 0;
  return Math.round(Math.max(6, 94 - 26 * Math.log10(g.rank)));
}

function label(g: { rank: number | null; hit?: boolean }): string {
  if (g.hit || g.rank === 0) return "Got it";
  if (g.rank === null) return "Cold";
  if (g.rank <= 10) return "Burning";
  if (g.rank <= 50) return "Hot";
  if (g.rank <= 150) return "Warm";
  if (g.rank <= 400) return "Lukewarm";
  return "Cool";
}

const rankText = (g: { rank: number | null; hit?: boolean }) =>
  g.hit || g.rank === 0 ? "\u2713" : g.rank === null ? "" : `#${g.rank.toLocaleString()}`;

const heatStyle = (g: { rank: number | null; hit?: boolean }) => ({ "--heat": heat(g) }) as React.CSSProperties;

function closeness(g: Guess): number {
  if (g.hit || g.rank === 0) return -1;
  return g.rank ?? 10_000;
}

function bestOf(guesses: Guess[]): Guess | undefined {
  return guesses.reduce<Guess | undefined>((best, g) => (!best || closeness(g) < closeness(best) ? g : best), undefined);
}

function trend(latest: Guess, previousBest: Guess | undefined): string | null {
  if (!previousBest) return null;
  const a = closeness(latest);
  const b = closeness(previousBest);
  if (a < b) return "Closer than your best";
  if (a === b) return "Same neighborhood";
  return "Colder than your best";
}

/** Same unlock rule as the server, so the extra-clue button appears as soon as a guess lands. */
function hintUnlocked(guesses: Guess[]): boolean {
  if (guesses.some((g) => g.hit || g.rank === 0)) return false;
  if (guesses.length >= 4) return true;
  if (guesses.length === 0) return false;
  const best = bestOf(guesses);
  return !best || best.rank === null || best.rank > 200;
}

function Clues({ prompt, extra }: { prompt: Record<string, unknown>; extra?: string | null }) {
  const letters = typeof prompt.letters === "number" ? prompt.letters : null;
  const starter = typeof prompt.starter === "string" && prompt.starter ? prompt.starter : null;
  if (!letters && !starter && !extra) return null;
  return (
    <ul className="hotcold-clues">
      {letters !== null && (
        <li>
          <span className="hotcold-clue-k">Length</span>
          <span>{letters} {letters === 1 ? "letter" : "letters"}</span>
        </li>
      )}
      {starter && (
        <li>
          <span className="hotcold-clue-k">Related word</span>
          <span>{starter}</span>
        </li>
      )}
      {extra && (
        <li>
          <span className="hotcold-clue-k">Extra clue</span>
          <span>{extra}</span>
        </li>
      )}
    </ul>
  );
}

function Meter({
  latest,
  best,
  note,
}: {
  latest: Guess | null;
  best: Guess | null;
  note: string | null;
}) {
  const shown = best ?? latest;
  return (
    <div className="hotcold-meter" style={shown ? heatStyle(shown) : undefined} data-empty={!latest} aria-live="polite">
      <div className="hotcold-meter-track" aria-hidden>
        <span className="hotcold-meter-fill" />
      </div>
      {latest && best ? (
        <div className="hotcold-meter-read" key={`${best.word}-${latest.word}`}>
          <div className="hotcold-best">
            <span className="hotcold-clue-k">Best so far</span>
            <span className="hotcold-meter-word">{best.word}</span>
            <span className="hotcold-meter-label">{label(best)}</span>
            {(best.hit || rankText(best)) && (
              <span className="hotcold-meter-rank">{best.hit ? "the secret word" : rankText(best)}</span>
            )}
          </div>
          {latest.word !== best.word && (
            <p className="hotcold-latest">
              Latest: <b>{latest.word}</b> · {label(latest)}
              {rankText(latest) && <span className="hotcold-meter-rank">{rankText(latest)}</span>}
            </p>
          )}
          {note && <p className="hotcold-trend">{note}</p>}
          {latest.rank === null && !latest.hit && (
            <p className="hint">Further off than the closest 1,000 words.</p>
          )}
        </div>
      ) : (
        <p className="hint">Your guesses show up here, from cold to hot.</p>
      )}
    </div>
  );
}

function Play({ state, token, refresh }: ModeProps) {
  const round = state.round!;
  const view = round.mine as { guesses?: Guess[]; left?: number; done?: boolean; hint?: string | null; hintReady?: boolean };
  const prompt = round.prompt;
  const maxGuesses = typeof prompt.guesses === "number" ? prompt.guesses : FALLBACK_GUESSES;
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [fresh, setFresh] = useState<Guess | null>(null);
  const [freshHint, setFreshHint] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const guesses = [...(view.guesses ?? [])];
  if (fresh && !guesses.some((g) => g.word === fresh.word)) guesses.push(fresh);
  const latest = guesses[guesses.length - 1] ?? null;
  const previous = guesses.length > 1 ? guesses.slice(0, -1) : [];
  const best = bestOf(guesses) ?? null;
  const left = Math.max(0, maxGuesses - guesses.length);
  const hit = guesses.find((g) => g.hit);
  const done = !!view.done || round.yourAnswer !== null || !!hit || left === 0;
  const extra = view.hint || freshHint;
  const hintReady = !extra && !done && (!!view.hintReady || hintUnlocked(guesses));

  useEffect(() => {
    if (!done && !busy) input.current?.focus();
  }, [done, busy]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!value.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await sendMove<Guess>(state, token, value);
      setFresh({ word: r.word, rank: r.rank, hit: r.hit });
      setValue("");
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function takeHint() {
    if (busy || !hintReady) return;
    setBusy(true);
    setError("");
    try {
      const r = await sendMove<{ hint: string }>(state, token, HINT_MOVE);
      setFreshHint(r.hint);
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hotcold-play">
      <Clues prompt={prompt} extra={extra} />

      {done ? (
        hit ? (
          <LockedIn answer={hit.word} note={`Found in ${guesses.length} ${guesses.length === 1 ? "guess" : "guesses"}. Waiting on the others`} />
        ) : (
          <LockedIn
            answer={best ? <>{best.word} <span className="hotcold-heat" style={heatStyle(best)}>{label(best)}</span></> : "No guesses"}
            note="Out of guesses. That's your closest. Waiting on the others"
          />
        )
      ) : (
        <form className="answer-form" onSubmit={submit}>
          <input
            ref={input}
            type="text"
            value={value}
            maxLength={MODE_META.hotcold.maxAnswerLength}
            placeholder={MODE_META.hotcold.placeholder}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="send"
            aria-label="Your guess"
            onChange={(e) => setValue(e.target.value)}
          />
          <button className="btn btn-accent" disabled={busy || !value.trim()}>
            {busy ? <span className="spinner" aria-label="Sending" /> : "Guess"}
          </button>
        </form>
      )}
      {error && <p className="error" role="alert" style={{ marginTop: 10 }}>{error}</p>}

      {!done && (
        <div className="hotcold-hint-row">
          {extra ? (
            <p className="hint">Extra clue taken. 150 points come off this round.</p>
          ) : hintReady ? (
            <>
              <button type="button" className="btn" onClick={takeHint} disabled={busy}>
                Extra clue
              </button>
              <span className="hint">One related word, 150 points.</span>
            </>
          ) : (
            <p className="hint">An extra clue unlocks if you are stuck.</p>
          )}
        </div>
      )}

      <div className="hotcold-left">
        <span className="hotcold-pips" aria-hidden>
          {Array.from({ length: maxGuesses }, (_, i) => (
            <span key={i} data-used={i < guesses.length} />
          ))}
        </span>
        <span className="hint">
          {left} {left === 1 ? "guess" : "guesses"} left
        </span>
      </div>

      {!done && <Meter latest={latest} best={best} note={latest ? trend(latest, bestOf(previous)) : null} />}

      {guesses.length > 0 && (
        <ol className="hotcold-history" aria-label="Your guesses, in the order you made them">
          {guesses.map((g) => (
            <li key={g.word} style={heatStyle(g)} data-latest={g === latest} data-hit={g.hit} data-best={best?.word === g.word}>
              <span className="hotcold-word">{g.word}</span>
              <span className="hotcold-bar" aria-hidden><span /></span>
              <span className="hotcold-heat">{label(g)}</span>
              <span className="hotcold-rank">{rankText(g) || "\u00a0"}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export const ui: ModeUI = {
  Prompt: ({ prompt, small, state }) => {
    if (small) {
      const target = state.reveal?.extra.target as string | undefined;
      return (
        <div className="hotcold-prompt">
          <p className="eyebrow">The secret word was</p>
          <h1 className="clue clue-small hotcold-target">{target ?? "?"}</h1>
        </div>
      );
    }
    return (
      <div className="hotcold-prompt">
        <p className="eyebrow">Find the secret word</p>
        <h1 className="clue">{String(prompt.category ?? "A word")}</h1>
      </div>
    );
  },

  Play,

  doneLabel: () => "Done",

  ResultWhat: ({ result }) => {
    const d = result.detail as { hit?: boolean; best?: string | null; rank?: number | null; guesses?: number; hinted?: boolean; hintCost?: number };
    const n = d.guesses ?? 0;
    const hintNote = d.hinted ? <span className="hint">extra clue −{d.hintCost ?? 150}</span> : null;
    if (!n || !d.best) return <span className="hint">No guesses</span>;
    if (d.hit)
      return (
        <>
          <span>{d.best}</span>
          <span className="tier t4">Got it in {n}</span>
          {hintNote}
        </>
      );
    const g = { rank: d.rank ?? null };
    return (
      <>
        <span>{d.best}</span>
        <span className="hotcold-heat" style={heatStyle(g)}>{label(g)}</span>
        <span className="hotcold-rank" style={heatStyle(g)}>{rankText(g)}</span>
        <span className="hint">closest of {n}</span>
        {hintNote}
      </>
    );
  },

  RevealExtra: ({ reveal }) => {
    const top = (reveal.extra.top as { word: string; rank: number }[] | undefined) ?? [];
    if (!top.length) return null;
    return (
      <div className="hotcold-top">
        <p className="eyebrow">Closest words</p>
        <ol>
          {top.map((t, i) => (
            <li key={t.word} style={{ ...heatStyle(t), "--i": i } as React.CSSProperties}>
              <span className="hotcold-top-n">{t.rank}</span>
              {t.word}
            </li>
          ))}
        </ol>
      </div>
    );
  },
};
