import { createHash } from "node:crypto";
import { normalize } from "../text";
import type { Submission } from "./shared";

/** One word in data/packs/fakedef.json. */
export type FakedefItem = {
  id: string;
  word: string;
  pos: string;
  definition: string;
};

export const POINTS = {
  /** For voting for the real definition (only when there was at least one fake to fool you). */
  spotted: 500,
  /** To each author of a fake, for every vote it gets. */
  fooled: 250,
  /** For writing (nearly) the real definition: you knew the word. */
  knewIt: 100,
} as const;

export const VOTE_STAGE = 1;

/** A line on the ballot. Authors and real stay on the server; players only ever see id and text. */
export interface BallotOption {
  id: string;
  text: string;
  real: boolean;
  /** Who wrote this fake. For the real one: players whose fake was basically the real definition. */
  authors: string[];
}

// ---- Masking rude words ----

// Whole words (with simple endings); the first two are masked even inside other words.
const ANYWHERE = ["fuck", "shit"];
const WORDS = [
  "arse", "arsehole", "ass", "asshole", "bastard", "bitch", "bollock", "bollocks", "boner", "boob", "boobs", "bugger",
  "bullshit", "clit", "cock", "crap", "cum", "cunt", "damn", "dick", "dildo", "douche", "fag", "faggot", "goddamn",
  "jizz", "nazi", "nigga", "nigger", "nude", "nudes", "penis", "piss", "porn", "porno", "prick", "pussy", "rape",
  "raping", "rapist", "retard", "sex", "sexy", "slag", "slut", "spunk", "tit", "tits", "titty", "twat", "vagina",
  "wank", "wanker", "whore",
];
const RUDE = new RegExp(
  `\\b(?:${WORDS.join("|")})(?:s|es|ed|ing|er|ers|y)?\\b|[a-z]*(?:${ANYWHERE.join("|")})[a-z]*`,
  "gi",
);

/** Replaces obviously rude words with asterisks, for showing a player's text to everyone. */
export function maskRude(text: string): string {
  return text.replace(RUDE, (w) => "*".repeat(w.length));
}

/**
 * Puts a fake in the same dress as a dictionary definition (capital first letter, one full stop at the end),
 * so the real one can't be picked out by its punctuation.
 */
export function tidyFake(text: string): string {
  const t = text.trim().replace(/\s+/g, " ").replace(/[\s.!?\u2026,;:]+$/, "");
  if (!t) return text.trim();
  return t.charAt(0).toUpperCase() + t.slice(1) + ".";
}

// ---- Comparing definitions ----

/** The key two fakes are merged on: case, spacing and punctuation don't matter. */
export function fakeKey(text: string): string {
  return normalize(text);
}

const STOP = new Set(
  ("a an the of to in on at by for from with and or but as is are was were be been being it its this that these " +
    "those which who whom whose what when where how than then so such very can could would should may might must " +
    "has have had do does did into onto over under out up down off about something someone somebody anything thing " +
    "things person people one ones kind sort type way used use usually often especially")
    .split(" "),
);

function stem(w: string): string {
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 4 && (w.endsWith("ed") || w.endsWith("es") || w.endsWith("ly"))) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1);
  return w;
}

/** The meaningful words of a definition, roughly stemmed ("watches boats" -> watch, boat). */
export function contentWords(text: string): Set<string> {
  return new Set(
    normalize(text)
      .split(" ")
      .filter((w) => w.length > 2 && !STOP.has(w))
      .map(stem),
  );
}

/**
 * True when a fake is basically the real definition: the same words in a different order, or nearly so.
 * Most of the real definition's words must appear in the fake, and most of the fake's words must be in the real one.
 */
export function matchesReal(fake: string, real: string): boolean {
  if (fakeKey(fake) === fakeKey(real)) return true;
  const r = contentWords(real);
  const f = contentWords(fake);
  if (r.size === 0 || f.size === 0) return false;
  let shared = 0;
  for (const w of f) if (r.has(w)) shared++;
  return shared / r.size >= 0.6 && shared / f.size >= 0.6;
}

// ---- The ballot ----

const hash = (s: string) => createHash("sha256").update(s).digest("hex");

/** Opaque, stable option id: the same text always gets the same id for this word. */
function optionId(itemId: string, key: string): string {
  return hash(`fakedef|${itemId}|${key}`).slice(0, 10);
}

/**
 * Every fake plus the real definition, identical fakes merged, in an order that is the same on every refresh for
 * this word and these players (and different for another room or another word).
 */
export function buildBallot(item: FakedefItem, subs: Submission[]): BallotOption[] {
  const realKey = fakeKey(item.definition);
  const real: BallotOption = { id: optionId(item.id, realKey), text: item.definition, real: true, authors: [] };
  const fakes = new Map<string, BallotOption>();
  const writers = subs.filter((s) => s.raw !== null && s.raw.trim()).sort((a, b) => (a.playerId < b.playerId ? -1 : 1));
  for (const s of writers) {
    const raw = s.raw!.trim();
    const key = fakeKey(raw);
    if (key === realKey || matchesReal(raw, item.definition)) {
      real.authors.push(s.playerId);
      continue;
    }
    if (!key) continue; // only punctuation: nothing to show
    const existing = fakes.get(key);
    if (existing) existing.authors.push(s.playerId);
    else fakes.set(key, { id: optionId(item.id, key), text: tidyFake(maskRude(raw)), real: false, authors: [s.playerId] });
  }
  const seed = `${item.id}|${subs.map((s) => s.playerId).sort().join(",")}`;
  return [real, ...fakes.values()]
    .map((o) => ({ o, k: hash(`${seed}|${o.id}`) }))
    .sort((a, b) => (a.k < b.k ? -1 : 1))
    .map((x) => x.o);
}

/** The player's vote (an option id), if they cast one. */
export function voteOf(sub: Submission): string | null {
  const m = (sub.moves ?? []).filter((m) => m.stage === VOTE_STAGE && m.final).at(-1);
  return m ? m.raw : null;
}

/** Why a vote isn't allowed, or null if it is. */
export function voteProblem(ballot: BallotOption[], playerId: string, optionIdRaw: string): string | null {
  const o = ballot.find((x) => x.id === optionIdRaw);
  if (!o) return "That definition isn't on the ballot.";
  if (!o.real && o.authors.includes(playerId)) return "That one's yours. Vote for the one you think is real.";
  return null;
}

export type FakedefDetail = {
  /** What they wrote, masked, or null. */
  fake: string | null;
  /** The ballot option their fake ended up as (the real one if they knew it). */
  option: string | null;
  /** The option's text as shown on the ballot (masked). */
  optionText: string | null;
  knewIt: boolean;
  vote: string | null;
  votedReal: boolean;
  /** How many players voted for their fake. */
  fooled: number;
  spottedPoints: number;
  fooledPoints: number;
  bonus: number;
};

export function scoreBallot(item: FakedefItem, subs: Submission[]) {
  const ballot = buildBallot(item, subs);
  const byId = new Map(ballot.map((o) => [o.id, o]));
  const anyFakes = ballot.some((o) => !o.real);
  const votes = new Map<string, string>();
  for (const s of subs) {
    const v = voteOf(s);
    if (v && byId.has(v) && !voteProblem(ballot, s.playerId, v)) votes.set(s.playerId, v);
  }
  const tally = new Map<string, number>();
  for (const v of votes.values()) tally.set(v, (tally.get(v) ?? 0) + 1);

  return subs.map((s) => {
    const mine = ballot.find((o) => o.authors.includes(s.playerId)) ?? null;
    const vote = votes.get(s.playerId) ?? null;
    const votedReal = vote !== null && byId.get(vote)!.real;
    const knewIt = !!mine?.real;
    const fooled = mine && !mine.real ? (tally.get(mine.id) ?? 0) : 0;
    const detail: FakedefDetail = {
      fake: s.raw ? maskRude(s.raw.trim()) : null,
      option: mine?.id ?? null,
      optionText: mine ? mine.text : null,
      knewIt,
      vote,
      votedReal,
      fooled,
      spottedPoints: votedReal && anyFakes ? POINTS.spotted : 0,
      fooledPoints: fooled * POINTS.fooled,
      bonus: knewIt ? POINTS.knewIt : 0,
    };
    return {
      playerId: s.playerId,
      points: detail.spottedPoints + detail.fooledPoints + detail.bonus,
      detail,
    };
  });
}

export interface RevealOption {
  text: string;
  real: boolean;
  authors: string[];
  voters: string[];
}

/** The reveal's list: the real definition first, then fakes, most-voted first. Built from stored score details. */
export function revealOptions(item: FakedefItem, scored: { playerId: string; detail: Record<string, unknown> }[]): RevealOption[] {
  const realKey = optionId(item.id, fakeKey(item.definition));
  const opts = new Map<string, RevealOption>();
  opts.set(realKey, { text: item.definition, real: true, authors: [], voters: [] });
  const get = (id: string, text: string | null) => {
    let o = opts.get(id);
    if (!o) opts.set(id, (o = { text: text ?? "", real: false, authors: [], voters: [] }));
    return o;
  };
  for (const s of scored) {
    const d = s.detail as Partial<FakedefDetail>;
    if (d.option) get(d.option, d.optionText ?? null).authors.push(s.playerId);
  }
  for (const s of scored) {
    const d = s.detail as Partial<FakedefDetail>;
    if (d.vote && opts.has(d.vote)) opts.get(d.vote)!.voters.push(s.playerId);
  }
  const [real, ...fakes] = opts.values();
  fakes.sort((a, b) => b.voters.length - a.voters.length || a.text.localeCompare(b.text));
  return [real, ...fakes];
}
