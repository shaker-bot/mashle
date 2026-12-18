"use client";

import { useEffect, useRef, useState } from "react";
import { MODE_META } from "@/lib/game";
import { sendAnswer } from "./actions";
import type { ModeProps as Props } from "./types";

/** "Locked in" card with a tick, shown once a player's answer is in. */
export function LockedIn({ answer, note = "Nice. Waiting on the others" }: { answer: React.ReactNode; note?: string }) {
  return (
    <div className="locked">
      <span className="locked-badge" aria-hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
      <div>
        <span className="eyebrow">Locked in</span>
        <div className="locked-answer">{answer}</div>
        <p className="hint waiting">{note}</p>
      </div>
    </div>
  );
}

/** The default: one answer per round, locked in on submit. */
export function AnswerForm({ state, token, refresh }: Props) {
  const round = state.round!;
  const meta = MODE_META[state.mode];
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
      await sendAnswer(state, token, value);
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {locked ? (
        <LockedIn answer={round.yourAnswer} />
      ) : (
        <form className="answer-form" onSubmit={submit}>
          <input
            ref={input}
            type="text"
            value={value}
            maxLength={meta.maxAnswerLength}
            placeholder={meta.placeholder}
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            aria-label="Your answer"
            onChange={(e) => setValue(e.target.value)}
          />
          <button className="btn btn-accent" disabled={busy || !value.trim()}>
            {busy ? <span className="spinner" aria-label="Sending" /> : "Submit"}
          </button>
        </form>
      )}
      {error && <p className="error" role="alert" style={{ marginTop: 10 }}>{error}</p>}
    </>
  );
}
