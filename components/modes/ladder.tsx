"use client";

import { useEffect, useRef, useState } from "react";
import { sendMove } from "./actions";
import { LockedIn } from "./common";
import type { ModeProps, ModeUI, RevealResult } from "./types";

interface LadderPrompt {
  start: string;
  end: string;
  len: number;
  par: number;
}

interface LadderDetail {
  ladder?: string[];
  finished?: boolean;
  steps?: number;
  par?: number;
  away?: number | null;
  speed?: number;
  stopped?: boolean;
}

const UNDO = "<undo>";
const STOP = "<stop>";

const asPrompt = (p: Record<string, unknown>) => p as unknown as LadderPrompt;
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

/** One word as a row of letter tiles. Letters that differ from `prev` are marked as the change. */
function Tiles({ word, prev, goal, len, kind, cursor }: { word: string; prev?: string; goal?: string; len: number; kind?: string; cursor?: number }) {
  const letters = Array.from({ length: len }, (_, i) => word[i] ?? "");
  return (
    <div className="ladder-tiles" data-kind={kind}>
      {letters.map((ch, i) => (
        <span
          key={i}
          className="ladder-tile"
          data-changed={!!ch && prev !== undefined && prev[i] !== ch}
          data-goal={!!ch && goal !== undefined && goal[i] === ch}
          data-cursor={cursor === i}
          data-empty={!ch}
        >
          {ch.toUpperCase()}
        </span>
      ))}
    </div>
  );
}

/** A small inline ladder for the reveal: WORD › WORD › WORD, the changed letter marked. */
function MiniLadder({ words, end }: { words: string[]; end?: string }) {
  return (
    <span className="ladder-mini">
      {words.map((w, i) => (
        <span key={i} className="ladder-mini-step">
          {i > 0 && <span className="ladder-mini-arrow" aria-hidden>›</span>}
          <span className="ladder-mini-word" data-end={w === end}>
            {[...w].map((ch, j) => (
              <span key={j} data-changed={i > 0 && words[i - 1][j] !== ch}>{ch.toUpperCase()}</span>
            ))}
          </span>
        </span>
      ))}
    </span>
  );
}

function Prompt({ prompt, small }: { prompt: Record<string, unknown>; small?: boolean }) {
  const p = asPrompt(prompt);
  if (small) {
    return (
      <div className="ladder-recap">
        <p className="eyebrow">The ladder was · par {p.par}</p>
        <p className="ladder-recap-words">
          <span>{p.start.toUpperCase()}</span>
          <span className="ladder-recap-to">to</span>
          <span>{p.end.toUpperCase()}</span>
        </p>
      </div>
    );
  }
  return (
    <div className="ladder-head">
      <p className="eyebrow">Change one letter at a time</p>
      <span className="ladder-par" title="The fewest steps it can be done in">Par {p.par}</span>
    </div>
  );
}

function Play({ state, token, refresh }: ModeProps) {
  const round = state.round!;
  const p = asPrompt(round.prompt);
  const serverLadder = (round.mine.ladder as string[] | undefined) ?? [];
  const [local, setLocal] = useState<string[] | null>(null);
  const ladder = local ?? serverLadder;
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [shake, setShake] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirmStop, setConfirmStop] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const locked = round.yourAnswer !== null;
  const current = ladder.length ? ladder[ladder.length - 1] : p.start;
  const finished = current === p.end;

  useEffect(() => {
    if (!locked) input.current?.focus();
  }, [locked]);

  useEffect(() => {
    if (!confirmStop) return;
    const t = setTimeout(() => setConfirmStop(false), 3000);
    return () => clearTimeout(t);
  }, [confirmStop]);

  async function send(text: string) {
    setBusy(true);
    setError("");
    try {
      const r = await sendMove<{ ladder: string[] }>(state, token, text);
      setLocal(r.ladder);
      if (text !== UNDO && text !== STOP) setValue("");
      await refresh();
      setLocal(null);
    } catch (err) {
      setError((err as Error).message);
      setShake((n) => n + 1);
    } finally {
      setBusy(false);
      input.current?.focus();
    }
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (value.length !== p.len || busy) {
      if (value.length && value.length !== p.len) {
        setError(`Use ${p.len} letters.`);
        setShake((n) => n + 1);
      }
      return;
    }
    void send(value);
  }

  function stop() {
    if (!confirmStop) {
      setConfirmStop(true);
      return;
    }
    setConfirmStop(false);
    void send(STOP);
  }

  const steps = ladder.length;
  return (
    <div className="ladder-play">
      <div className="ladder-board" onClick={() => input.current?.focus()}>
        <div className="ladder-rung">
          <span className="ladder-label">Start</span>
          <Tiles word={p.start} len={p.len} kind="start" goal={p.end} />
        </div>
        {ladder.map((w, i) => (
          <div className="ladder-rung" key={`${i}-${w}`} data-new={i === ladder.length - 1}>
            <span className="ladder-label">{i + 1}</span>
            <Tiles word={w} prev={i ? ladder[i - 1] : p.start} len={p.len} kind={w === p.end ? "done" : "step"} goal={p.end} />
          </div>
        ))}
        {!locked && !finished && (
          <form className="ladder-rung ladder-entry" onSubmit={submit}>
            <span className="ladder-label">{steps + 1}</span>
            <div className="ladder-input-wrap">
              <div key={shake} className={shake ? "ladder-shake" : undefined}>
                <Tiles word={value.toLowerCase()} prev={current} len={p.len} kind="entry" cursor={Math.min(value.length, p.len - 1)} />
              </div>
              <input
                ref={input}
                className="ladder-input"
                type="text"
                value={value}
                maxLength={p.len}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                enterKeyHint="go"
                aria-label={`Next word, ${p.len} letters`}
                onChange={(e) => {
                  setValue(e.target.value.replace(/[^a-z]/gi, "").slice(0, p.len).toUpperCase());
                  setError("");
                }}
              />
            </div>
            <button className="btn btn-accent ladder-go" disabled={busy || value.length !== p.len} aria-label="Add this step">
              {busy ? <span className="spinner" aria-label="Sending" /> : "Step"}
            </button>
          </form>
        )}
        {!finished && (
          <div className="ladder-rung ladder-goal">
            <span className="ladder-label">End</span>
            <Tiles word={p.end} len={p.len} kind="end" goal={current} />
          </div>
        )}
      </div>

      {error && <p className="error ladder-error" role="alert">{error}</p>}

      {locked ? (
        <div className="ladder-locked">
          {finished ? (
            <LockedIn
              answer={`Made it in ${plural(steps, "step")}`}
              note={steps <= p.par ? "That's par. Waiting on the others" : `Par was ${p.par}. Waiting on the others`}
            />
          ) : (
            <LockedIn answer={`Stopped at ${current.toUpperCase()}`} note="Your progress is banked. Waiting on the others" />
          )}
        </div>
      ) : (
        <div className="ladder-actions">
          <span className="hint ladder-count">
            {steps === 0 ? `Par ${p.par}` : `${plural(steps, "step")} · par ${p.par}`}
          </span>
          <div className="ladder-buttons">
            <button type="button" className="btn btn-ghost btn-small" disabled={busy || steps === 0} onClick={() => void send(UNDO)}>
              Undo
            </button>
            <button type="button" className="btn-link ladder-stop" disabled={busy} onClick={stop}>
              {confirmStop ? "Tap again to stop" : "Stop here"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function ResultWhat({ result }: { result: RevealResult }) {
  const d = result.detail as LadderDetail;
  const words = d.ladder ?? [];
  if (words.length <= 1) return <span className="hint">No steps</span>;
  const end = d.finished ? words[words.length - 1] : undefined;
  const over = (d.steps ?? 0) - (d.par ?? 0);
  return (
    <>
      <MiniLadder words={words} end={end} />
      {d.finished ? (
        <span className={`tier ${over <= 0 ? "t4" : "t3"}`}>{over <= 0 ? "Par" : `${plural(over, "step")} over par`}</span>
      ) : (
        <span className="tier t0">{d.away ? `${plural(d.away, "step")} away` : "Didn't finish"}</span>
      )}
      {!!d.speed && <span className="bonus">+{d.speed} speed</span>}
    </>
  );
}

function RevealExtra({ reveal }: { reveal: { extra: Record<string, unknown> } }) {
  const path = (reveal.extra.path as string[] | undefined) ?? [];
  if (path.length < 2) return null;
  return (
    <div className="best-link ladder-best">
      <span className="hint">A shortest ladder, {plural(path.length - 1, "step")}</span>
      <MiniLadder words={path} end={path[path.length - 1]} />
    </div>
  );
}

export const ui: ModeUI = {
  Prompt,
  Play,
  doneLabel: () => "Done",
  ResultWhat,
  RevealExtra,
};
