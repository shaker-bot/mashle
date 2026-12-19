"use client";

import { HERD_BONUS, LIKELY_BONUS, MATCH_POINTS } from "@/lib/modes/herd-match";
import { Avatar } from "../Avatar";
import { CountUp } from "../motion";
import { AnswerForm } from "./common";
import type { ModeUI, RevealResult } from "./types";

interface Group {
  label: string;
  playerIds: string[];
  herd: boolean;
  likely: boolean;
  points: number;
}

const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

function Tags({ herd, likely }: { herd?: boolean; likely?: boolean }) {
  return (
    <>
      {herd && <span className="herd-tag herd-tag-herd">Herd</span>}
      {likely && <span className="herd-tag">Likely answer</span>}
    </>
  );
}

/** How a player's points add up, in words. */
function breakdown(r: RevealResult): string {
  const d = r.detail as { blank?: boolean; matches?: number; herd?: boolean; likely?: boolean };
  if (d.blank || d.matches === undefined) return "No answer";
  const parts: string[] = [];
  if (d.matches) parts.push(`${plural(d.matches, "match", "matches")} +${d.matches * MATCH_POINTS}`);
  if (d.herd) parts.push(`herd +${HERD_BONUS}`);
  if (d.likely) parts.push(`likely +${LIKELY_BONUS}`);
  return parts.length ? parts.join(" · ") : "On their own";
}

export const ui: ModeUI = {
  Prompt: ({ prompt, small }) => (
    <>
      <p className="eyebrow">{small ? "The prompt was" : "Say what the room will say"}</p>
      <h1 className={small ? "clue clue-small" : "clue"}>{String(prompt.prompt ?? "")}</h1>
    </>
  ),

  Play: (props) => (
    <>
      <AnswerForm {...props} />
      {props.state.round?.yourAnswer === null && (
        <p className="hint herd-play-hint">Go with your first thought. Plurals and small typos don&apos;t matter.</p>
      )}
    </>
  ),

  RevealBody: ({ reveal, state }) => {
    const groups = (reveal.extra.groups as Group[] | undefined) ?? [];
    const names = new Map(state.players.map((p) => [p.id, p.name]));
    const nameOf = (id: string) => names.get(id) ?? "Someone";
    const total = Math.max(1, reveal.results.length);
    const shared = groups.filter((g) => g.playerIds.length > 1);
    const alone = groups.filter((g) => g.playerIds.length === 1);
    const blank = reveal.results.filter((r) => !groups.some((g) => g.playerIds.includes(r.playerId)));
    const results = [...reveal.results].sort((a, b) => b.points - a.points);
    let i = 0;

    return (
      <div className="herd-reveal">
        {shared.length === 0 && groups.length > 1 && <p className="herd-none">Nobody matched this time.</p>}
        {shared.length > 0 && (
          <ul className="herd-groups" aria-label="Answers, grouped">
            {shared.map((g) => (
              <li
                key={g.label + g.playerIds[0]}
                className="herd-group"
                data-herd={g.herd}
                data-me={g.playerIds.includes(state.you.id)}
                style={{ "--i": i++ } as React.CSSProperties}
              >
                <div className="herd-group-head">
                  <span className="herd-answer">{g.label}</span>
                  <span className="herd-count">{g.playerIds.length}</span>
                </div>
                <div className="herd-share" aria-hidden>
                  <span style={{ width: `${(g.playerIds.length / total) * 100}%` }} />
                </div>
                <div className="herd-group-foot">
                  <ul className="herd-members">
                    {g.playerIds.map((id) => (
                      <li key={id} className={id === state.you.id ? "me" : ""}>
                        <Avatar name={nameOf(id)} size="sm" />
                        {nameOf(id)}
                      </li>
                    ))}
                  </ul>
                  <span className="herd-tags">
                    <Tags herd={g.herd} likely={g.likely} />
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
        {alone.length > 0 && (
          <section className="herd-alone" style={{ "--i": i++ } as React.CSSProperties}>
            <h3 className="herd-sub">On their own</h3>
            <ul>
              {alone.map((g) => (
                <li key={g.playerIds[0]} className={g.playerIds[0] === state.you.id ? "me" : ""}>
                  <Avatar name={nameOf(g.playerIds[0])} size="sm" />
                  <span className="herd-alone-answer">{g.label}</span>
                  <span className="hint herd-alone-who">{nameOf(g.playerIds[0])}</span>
                  <Tags likely={g.likely} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {blank.length > 0 && (
          <p className="hint herd-blank">No answer: {blank.map((r) => nameOf(r.playerId)).join(", ")}</p>
        )}

        <h3 className="herd-sub herd-points-head">Points this round</h3>
        <ul className="herd-points">
          {results.map((r, j) => (
            <li key={r.playerId} className={r.playerId === state.you.id ? "me" : ""} style={{ "--i": j } as React.CSSProperties}>
              <Avatar name={nameOf(r.playerId)} size="sm" />
              <span className="herd-points-who">{nameOf(r.playerId)}</span>
              <span className="herd-points-how hint">{breakdown(r)}</span>
              <span className="herd-points-pts">
                <CountUp value={r.points} delay={j * 60 + 400} format />
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  },

  RevealExtra: ({ reveal }) => {
    const likely = (reveal.extra.likely as string[] | undefined) ?? [];
    if (!likely.length) return null;
    return (
      <p className="hint herd-likely">
        Likely answers: <strong>{likely.join(", ")}</strong>
      </p>
    );
  },
};
