"use client";

import { useEffect, useRef, useState } from "react";
import { MODE_META } from "@/lib/game";
import type { RevealView } from "@/lib/play";
import type { RoomState } from "@/lib/rooms";
import { Avatar } from "../Avatar";
import { CountUp } from "../motion";
import { sendAnswer, sendMove } from "./actions";
import { LockedIn } from "./common";
import type { ModeProps, ModeUI } from "./types";

interface BallotLine {
  id: string;
  text: string;
  mine: boolean;
}

interface RevealOption {
  text: string;
  real: boolean;
  authors: string[];
  voters: string[];
}

interface Detail {
  knewIt?: boolean;
  votedReal?: boolean;
  vote?: string | null;
  fooled?: number;
  spottedPoints?: number;
  fooledPoints?: number;
  bonus?: number;
  fake?: string | null;
}

const LETTERS = "ABCDEFGHIJKLMNOP";

function Prompt({ prompt, small, state }: { prompt: Record<string, unknown>; small?: boolean; state: RoomState }) {
  const voting = !small && (state.round?.stage ?? 0) > 0;
  return (
    <div className={`fakedef-word${small || voting ? " fakedef-word-small" : ""}`}>
      <p className="eyebrow">{small ? "The word was" : voting ? "Which is the real meaning of" : "Make up a meaning for"}</p>
      <h1 className={small || voting ? "clue clue-small" : "clue"}>
        {String(prompt.word ?? "")}
        {voting && <span className="fakedef-q">?</span>}
      </h1>
      {!!prompt.pos && <span className="fakedef-pos">{String(prompt.pos)}</span>}
    </div>
  );
}

function Play(props: ModeProps) {
  return props.state.round!.stage === 0 ? <Write {...props} /> : <Ballot key="vote" {...props} />;
}

function Write({ state, token, refresh }: ModeProps) {
  const round = state.round!;
  const max = MODE_META[state.mode].maxAnswerLength;
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null);
  const locked = round.yourAnswer !== null;

  useEffect(() => {
    if (!locked) box.current?.focus();
  }, [locked]);

  async function submit(e?: React.FormEvent) {
    e?.preventDefault();
    if (!value.trim() || busy) return;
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

  if (locked) {
    return (
      <LockedIn
        answer={<span className="fakedef-locked-text">{round.yourAnswer}</span>}
        note="Nice. When everyone's in, you'll vote on the real one."
      />
    );
  }

  const left = max - value.length;
  return (
    <form className="fakedef-write" onSubmit={submit}>
      <textarea
        ref={box}
        value={value}
        maxLength={max}
        rows={3}
        placeholder="Write it like a dictionary would…"
        aria-label="Your fake definition"
        enterKeyHint="send"
        onChange={(e) => setValue(e.target.value.replace(/\n/g, " "))}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <div className="fakedef-write-foot">
        <span className="hint" data-low={left <= 20} aria-live="polite">
          {left} {left === 1 ? "character" : "characters"} left
        </span>
        <button className="btn btn-accent" disabled={busy || !value.trim()}>
          {busy ? <span className="spinner" aria-label="Sending" /> : "Submit"}
        </button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

function Ballot({ state, token, refresh }: ModeProps) {
  const mine = state.round!.mine as { ballot?: BallotLine[]; vote?: string | null; fakes?: number };
  const ballot = mine.ballot ?? [];
  const [picked, setPicked] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const vote = mine.vote ?? sent;
  const onlyReal = ballot.length === 1;

  async function cast(id: string) {
    setBusy(true);
    setError("");
    try {
      await sendMove(state, token, id);
      setSent(id);
      await refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (onlyReal && !vote) {
    return (
      <div className="fakedef-ballot">
        <p className="notice">Nobody wrote a fake this time, so there's nothing to vote on. Here's the real one:</p>
        <p className="fakedef-only">{ballot[0].text}</p>
        <button type="button" className="btn btn-accent" disabled={busy} onClick={() => cast(ballot[0].id)}>
          Carry on
        </button>
        {error && <p className="error" role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div className="fakedef-ballot" data-voted={!!vote}>
      {vote ? (
        <LockedIn
          answer={<span className="fakedef-locked-text">Vote in</span>}
          note="Waiting on the others. The reveal shows who wrote what."
        />
      ) : (
        <p className="hint">Tap the definition you think is real, then lock it in.</p>
      )}
      <ol className="fakedef-options" aria-label="Definitions">
        {ballot.map((o, i) => {
          const chosen = vote ? vote === o.id : picked === o.id;
          return (
            <li key={o.id} style={{ "--i": i } as React.CSSProperties}>
              <button
                type="button"
                className="fakedef-option"
                aria-pressed={chosen}
                data-mine={o.mine}
                disabled={o.mine || !!vote || busy}
                onClick={() => setPicked(o.id)}
              >
                <span className="fakedef-letter" aria-hidden>{LETTERS[i] ?? "•"}</span>
                <span className="fakedef-option-text">{o.text}</span>
                {o.mine && <span className="fakedef-tag">Yours</span>}
                {chosen && vote && <span className="fakedef-tag fakedef-tag-on">Your vote</span>}
              </button>
            </li>
          );
        })}
      </ol>
      {!vote && (
        <div className="fakedef-vote-foot">
          <button type="button" className="btn btn-accent" disabled={!picked || busy} onClick={() => picked && cast(picked)}>
            {busy ? <span className="spinner" aria-label="Sending" /> : picked ? `Vote for ${LETTERS[ballot.findIndex((o) => o.id === picked)] ?? "this"}` : "Pick one"}
          </button>
        </div>
      )}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

function Names({ ids, names, empty }: { ids: string[]; names: Map<string, string>; empty: string }) {
  if (ids.length === 0) return <span className="hint">{empty}</span>;
  return (
    <span className="fakedef-names">
      {ids.map((id) => (
        <span key={id} className="fakedef-name">
          <Avatar name={names.get(id) ?? "?"} size="sm" />
          {names.get(id) ?? "Someone who left"}
        </span>
      ))}
    </span>
  );
}

function RevealBody({ reveal, state }: { reveal: RevealView; state: RoomState }) {
  const names = new Map(state.players.map((p) => [p.id, p.name]));
  const options = (reveal.extra.options as RevealOption[] | undefined) ?? [];
  const [real, ...fakes] = options;
  const results = [...reveal.results].sort((a, b) => b.points - a.points);
  if (!real) return null;
  return (
    <div className="fakedef-reveal">
      <section className="fakedef-real">
        <span className="eyebrow">The real meaning</span>
        <p className="fakedef-real-text">{real.text}</p>
        <p className="fakedef-line">
          <span className="fakedef-label">Spotted by</span>
          <Names ids={real.voters} names={names} empty="Nobody. Everyone was fooled!" />
        </p>
        {real.authors.length > 0 && (
          <p className="fakedef-line">
            <span className="fakedef-label">Knew it</span>
            <Names ids={real.authors} names={names} empty="" />
          </p>
        )}
      </section>
      {fakes.length > 0 && (
        <ul className="fakedef-fakes">
          {fakes.map((o, i) => (
            <li key={i} style={{ "--i": i } as React.CSSProperties} data-fooled={o.voters.length > 0}>
              <p className="fakedef-fake-text">{o.text}</p>
              <p className="fakedef-line">
                <span className="fakedef-label">By</span>
                <Names ids={o.authors} names={names} empty="Someone who left" />
              </p>
              <p className="fakedef-line">
                <span className="fakedef-label">Fooled</span>
                <Names ids={o.voters} names={names} empty="Nobody" />
              </p>
            </li>
          ))}
        </ul>
      )}
      {fakes.length === 0 && <p className="hint">Nobody wrote a fake this round.</p>}
      <ul className="results fakedef-points">
        {results.map((r, i) => {
          const d = r.detail as Detail;
          return (
            <li key={r.playerId} className={r.playerId === state.you.id ? "me" : ""} style={{ "--i": i } as React.CSSProperties}>
              <Avatar name={names.get(r.playerId) ?? "?"} />
              <span className="who">{names.get(r.playerId) ?? "Someone"}</span>
              <span className="what">
                {!!d.spottedPoints && <span className="tier t3">Spotted it +{d.spottedPoints}</span>}
                {!!d.fooledPoints && <span className="tier t4">Fooled {d.fooled} +{d.fooledPoints}</span>}
                {!!d.bonus && <span className="bonus">Knew it +{d.bonus}</span>}
                {!r.points && <span className="hint">{d.vote ? "Got fooled" : d.fake === null ? "Sat this one out" : "No points"}</span>}
              </span>
              <span className="pts"><CountUp value={r.points} delay={i * 90 + 300} format /></span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export const ui: ModeUI = {
  Prompt,
  Play,
  doneLabel: (stage) => (stage === 0 ? "Definitions in" : "Votes in"),
  RevealBody,
};
