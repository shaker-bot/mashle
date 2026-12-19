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

const MAX_GUESSES = 10;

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
  g.hit || g.rank === 0 ? "\u2713" : g.rank === null ? "cold" : `#${g.rank.toLocaleString()}`;

const heatStyle = (g: { rank: number | null; hit?: boolean }) => ({ "--heat": heat(g) }) as React.CSSProperties;

/** Closest first: the hit, then by rank, then cold guesses in the order they were made. */
function sorted(guesses: Guess[]): Guess[] {
  const key = (g: Guess) => (g.hit ? -1 : g.rank ?? 10_000);
  return guesses.map((g, i) => ({ g, i })).sort((a, b) => key(a.g) - key(b.g) || a.i - b.i).map((x) => x.g);
}

function Meter({ guess }: { guess: Guess | null }) {
  return (
    <div className="hotcold-meter" style={guess ? heatStyle(guess) : undefined} data-empty={!guess} aria-live="polite">
      <div className="hotcold-meter-track" aria-hidden>
        <span className="hotcold-meter-fill" />
      </div>
      {guess ? (
        <div className="hotcold-meter-read" key={guess.word}>
          <span className="hotcold-meter-word">{guess.word}</span>
          <span className="hotcold-meter-rank">{guess.hit ? "the secret word" : rankText(guess)}</span>
          <span className="hotcold-meter-label">{label(guess)}</span>
        </div>
      ) : (
        <p className="hint">Your guesses show up here, from cold to hot.</p>
      )}
    </div>
  );
}

function Play({ state, token, refresh }: ModeProps) {
  const round = state.round!;
  const view = round.mine as { guesses?: Guess[]; left?: number; done?: boolean };
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // The latest result straight from the server, until the next poll brings it into the view.
  const [fresh, setFresh] = useState<Guess | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const guesses = [...(view.guesses ?? [])];
  if (fresh && !guesses.some((g) => g.word === fresh.word)) guesses.push(fresh);
  const latest = guesses[guesses.length - 1] ?? null;
  const left = Math.max(0, MAX_GUESSES - guesses.length);
  const hit = guesses.find((g) => g.hit);
  const done = !!view.done || round.yourAnswer !== null || !!hit || left === 0;
  const best = sorted(guesses)[0];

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

  return (
    <div className="hotcold-play">
      {done ? (
        hit ? (
          <LockedIn answer={hit.word} note={`Found in ${guesses.length} ${guesses.length === 1 ? "guess" : "guesses"}. Waiting on the others`} />
        ) : (
          <LockedIn
            answer={best ? <>{best.word} <span className="hotcold-rank" style={heatStyle(best)}>{rankText(best)}</span></> : "No guesses"}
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

      <div className="hotcold-left">
        <span className="hotcold-pips" aria-hidden>
          {Array.from({ length: MAX_GUESSES }, (_, i) => (
            <span key={i} data-used={i < guesses.length} />
          ))}
        </span>
        <span className="hint">
          {left} {left === 1 ? "guess" : "guesses"} left
        </span>
      </div>

      {!done && <Meter guess={latest} />}

      {guesses.length > 0 && (
        <ol className="hotcold-history" aria-label="Your guesses, closest first">
          {sorted(guesses).map((g) => (
            <li key={g.word} style={heatStyle(g)} data-latest={g === latest} data-hit={g.hit}>
              <span className="hotcold-word">{g.word}</span>
              <span className="hotcold-bar" aria-hidden><span /></span>
              <span className="hotcold-rank">{rankText(g)}</span>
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
    const d = result.detail as { hit?: boolean; best?: string | null; rank?: number | null; guesses?: number };
    const n = d.guesses ?? 0;
    if (!n || !d.best) return <span className="hint">No guesses</span>;
    if (d.hit)
      return (
        <>
          <span>{d.best}</span>
          <span className="tier t4">Got it in {n}</span>
        </>
      );
    const g = { rank: d.rank ?? null };
    return (
      <>
        <span>{d.best}</span>
        <span className="hotcold-rank" style={heatStyle(g)}>{rankText(g)}</span>
        <span className="hint">closest of {n}</span>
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
