import { AppError } from "../errors";
import { isCorrect } from "./judge";
import type { Board } from "./pack";

/*
 * The rules of Ydrapoej as plain functions over a JSON state, with the clock and the dice passed in.
 * lib/ydrapoej/rooms.ts stores the state and holds a row lock around every change. All times are epoch milliseconds.
 */

export const SECONDS = { pick: 30, buzz: 10, answer: 15, wager: 25, dailyDouble: 25, result: 7, resultWithMiss: 10, finalWager: 40, finalAnswer: 50 };
/** Typed answers that arrive just after the visible deadline still count. */
const GRACE_MS = 1500;
/** Buzzers unlock again this long after a wrong answer, so every screen has caught up by then. */
const REOPEN_MS = 2000;
export const MAX_ANSWER = 80;
/** Anyone may bet this much on the Final, even with a low or negative score. */
export const FINAL_FLOOR = 1000;

export type Step = "pick" | "clue" | "answer" | "wager" | "result" | "finalWager" | "finalAnswer" | "done";

export interface Attempt {
  player: string;
  raw: string;
  ok: boolean;
  /** Points won or lost. */
  delta: number;
}

export interface GameState {
  step: Step;
  /** When the current step runs out. */
  endsAt: number | null;
  boards: { id: string; doubles: string[]; done: string[] }[];
  /** Index of the board in play. */
  at: number;
  picker: string;
  scores: Record<string, number>;
  live: { c: number; r: number; daily: boolean; stake: number; openAt: number; buzzed: string | null; attempts: Attempt[] } | null;
  finals: Record<string, { wager?: number; raw?: string; ok?: boolean }>;
}

export interface Ctx {
  now: number;
  /** Everyone in the room, in joining order. */
  players: string[];
  boards: Record<string, Board>;
  /** A random whole number from 0 up to (not including) n. */
  rand: (n: number) => number;
}

export type Action =
  | { type: "pick"; c: number; r: number }
  | { type: "buzz" }
  | { type: "answer"; text: string }
  | { type: "wager"; amount: number }
  | { type: "next" }
  | { type: "accept"; player: string }
  | { type: "skipBoard" };

const cell = (c: number, r: number) => `${c}-${r}`;
export const valueOf = (boardIndex: number, row: number) => (row + 1) * 200 * (boardIndex + 1);

export function newGame(boardIds: string[], ctx: Ctx): GameState {
  return {
    step: "pick",
    endsAt: ctx.now + SECONDS.pick * 1000,
    boards: boardIds.map((id, i) => ({ id, doubles: placeDoubles(i + 1, ctx.rand), done: [] })),
    at: 0,
    picker: ctx.players[ctx.rand(ctx.players.length)],
    scores: Object.fromEntries(ctx.players.map((p) => [p, 0])),
    live: null,
    finals: {},
  };
}

/** Daily Doubles go in different categories and never in the easiest row. */
function placeDoubles(n: number, rand: Ctx["rand"]): string[] {
  const columns = [0, 1, 2, 3, 4, 5];
  return Array.from({ length: n }, () => cell(columns.splice(rand(columns.length), 1)[0], 1 + rand(4)));
}

function boardOf(s: GameState, ctx: Ctx): Board {
  return ctx.boards[s.boards[s.at].id];
}

function liveClue(s: GameState, ctx: Ctx) {
  return boardOf(s, ctx).categories[s.live!.c].clues[s.live!.r];
}

function finalClue(s: GameState, ctx: Ctx) {
  return ctx.boards[s.boards[s.boards.length - 1].id].final;
}

function go(s: GameState, step: Step, endsAt: number | null) {
  s.step = step;
  s.endsAt = endsAt;
}

const after = (ctx: Ctx, seconds: number) => ctx.now + seconds * 1000;

/** Time to read a clue aloud before the buzzers unlock. */
function readingMs(text: string): number {
  return Math.min(8000, Math.max(3000, 1500 + text.split(/\s+/).length * 280));
}

export function maxWager(s: GameState, player: string): number {
  return Math.max(s.scores[player] ?? 0, valueOf(s.at, 4));
}

export function maxFinalWager(s: GameState, player: string): number {
  return Math.max(s.scores[player] ?? 0, FINAL_FLOOR);
}

function openClue(s: GameState, ctx: Ctx, c: number, r: number) {
  const key = cell(c, r);
  const board = s.boards[s.at];
  board.done.push(key);
  const daily = board.doubles.includes(key);
  s.live = { c, r, daily, stake: valueOf(s.at, r), openAt: 0, buzzed: null, attempts: [] };
  if (daily) {
    s.live.buzzed = s.picker;
    go(s, "wager", after(ctx, SECONDS.wager));
  } else {
    s.live.openAt = ctx.now + readingMs(liveClue(s, ctx).text);
    go(s, "clue", s.live.openAt + SECONDS.buzz * 1000);
  }
}

function autoPick(s: GameState, ctx: Ctx) {
  const done = new Set(s.boards[s.at].done);
  for (let r = 0; r < 5; r++) {
    const open = [0, 1, 2, 3, 4, 5].filter((c) => !done.has(cell(c, r)));
    if (open.length) return openClue(s, ctx, open[ctx.rand(open.length)], r);
  }
}

function showResult(s: GameState, ctx: Ctx) {
  s.live!.buzzed = null;
  go(s, "result", after(ctx, s.live!.attempts.some((a) => !a.ok) ? SECONDS.resultWithMiss : SECONDS.result));
}

function judgeLive(s: GameState, ctx: Ctx, raw: string) {
  const live = s.live!;
  const player = live.buzzed!;
  const ok = raw !== "" && isCorrect(liveClue(s, ctx).answers, raw);
  const delta = ok ? live.stake : -live.stake;
  live.attempts.push({ player, raw, ok, delta });
  if (player in s.scores) s.scores[player] += delta;
  live.buzzed = null;
  if (ok) s.picker = player;
  if (ok || live.daily || !someoneCanBuzz(s, ctx)) return showResult(s, ctx);
  live.openAt = ctx.now + REOPEN_MS;
  go(s, "clue", live.openAt + SECONDS.buzz * 1000);
}

function someoneCanBuzz(s: GameState, ctx: Ctx) {
  return ctx.players.some((p) => !s.live!.attempts.some((a) => a.player === p));
}

function leaveResult(s: GameState, ctx: Ctx) {
  s.live = null;
  if (s.boards[s.at].done.length >= 30) return endBoard(s, ctx);
  go(s, "pick", after(ctx, SECONDS.pick));
}

function endBoard(s: GameState, ctx: Ctx) {
  s.live = null;
  if (s.at + 1 < s.boards.length) {
    s.at++;
    // Whoever is furthest behind picks first on the second board.
    s.picker = [...ctx.players].sort((a, b) => s.scores[a] - s.scores[b])[0];
    return go(s, "pick", after(ctx, SECONDS.pick));
  }
  go(s, "finalWager", after(ctx, SECONDS.finalWager));
}

function finish(s: GameState, ctx: Ctx) {
  const answers = finalClue(s, ctx).clue.answers;
  for (const p of ctx.players) {
    const f = (s.finals[p] ??= {});
    f.wager ??= 0;
    f.raw ??= "";
    f.ok = f.raw !== "" && isCorrect(answers, f.raw);
    s.scores[p] += f.ok ? f.wager : -f.wager;
  }
  go(s, "done", null);
}

/** Moves the game past any deadline that has gone by, or that nobody is left to wait for. Returns true if it changed anything. */
export function advance(s: GameState, ctx: Ctx): boolean {
  if (ctx.players.length === 0 || s.step === "done") return false;
  let changed = false;
  for (const p of ctx.players) {
    if (!(p in s.scores)) {
      s.scores[p] = 0;
      changed = true;
    }
  }
  if (!ctx.players.includes(s.picker)) {
    s.picker = ctx.players[0];
    changed = true;
  }
  const late = (grace = 0) => s.endsAt !== null && ctx.now >= s.endsAt + grace;
  const gone = !!s.live?.buzzed && !ctx.players.includes(s.live.buzzed);
  const everyone = (has: "wager" | "raw") => ctx.players.every((p) => s.finals[p]?.[has] !== undefined);
  switch (s.step) {
    case "pick":
      if (!late()) return changed;
      autoPick(s, ctx);
      return true;
    case "clue":
      if (!late() && someoneCanBuzz(s, ctx)) return changed;
      showResult(s, ctx);
      return true;
    case "wager":
      if (gone) showResult(s, ctx);
      else if (late(GRACE_MS)) go(s, "answer", after(ctx, SECONDS.dailyDouble));
      else return changed;
      return true;
    case "answer":
      if (!gone && !late(GRACE_MS)) return changed;
      judgeLive(s, ctx, "");
      return true;
    case "result":
      if (!late()) return changed;
      leaveResult(s, ctx);
      return true;
    case "finalWager":
      if (!late(GRACE_MS) && !everyone("wager")) return changed;
      go(s, "finalAnswer", after(ctx, SECONDS.finalAnswer));
      return true;
    case "finalAnswer":
      if (!late(GRACE_MS) && !everyone("raw")) return changed;
      finish(s, ctx);
      return true;
  }
}

function wholeNumber(raw: unknown, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) throw new AppError(400, `Bet a whole number from ${min} to ${max.toLocaleString("en-US")}.`);
  return n;
}

function cleanAnswer(raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ").slice(0, MAX_ANSWER) : "";
  if (!text) throw new AppError(400, "Type an answer first.");
  return text;
}

const TOO_LATE = "That part of the game has moved on.";

/** Applies one player's action. Call advance() first. Throws an AppError when the action isn't allowed. */
export function act(s: GameState, player: string, isHost: boolean, action: Action, ctx: Ctx) {
  switch (action.type) {
    case "pick": {
      if (s.step !== "pick") throw new AppError(409, TOO_LATE);
      if (player !== s.picker) throw new AppError(403, "It's someone else's turn to pick.");
      const { c, r } = action;
      if (![0, 1, 2, 3, 4, 5].includes(c) || ![0, 1, 2, 3, 4].includes(r)) throw new AppError(400, "Pick a clue from the board.");
      if (s.boards[s.at].done.includes(cell(c, r))) throw new AppError(409, "That clue has been played.");
      return openClue(s, ctx, c, r);
    }
    case "buzz": {
      // Losing the race to the buzzer isn't an error: the fresh state shows who won it.
      if (s.step !== "clue") return;
      if (ctx.now < s.live!.openAt) throw new AppError(409, "Too early! Wait for the buzzer to light up.");
      if (s.live!.attempts.some((a) => a.player === player)) throw new AppError(409, "You've already tried this one.");
      s.live!.buzzed = player;
      return go(s, "answer", after(ctx, SECONDS.answer));
    }
    case "answer": {
      if (s.step === "finalAnswer") {
        const mine = (s.finals[player] ??= {});
        if (mine.raw !== undefined) throw new AppError(409, "Your answer is already in.");
        mine.raw = cleanAnswer(action.text);
        return void advance(s, ctx);
      }
      if (s.step !== "answer" || s.live!.buzzed !== player) throw new AppError(409, TOO_LATE);
      return judgeLive(s, ctx, cleanAnswer(action.text));
    }
    case "wager": {
      if (s.step === "finalWager") {
        const mine = (s.finals[player] ??= {});
        if (mine.wager !== undefined) throw new AppError(409, "Your bet is already in.");
        mine.wager = wholeNumber(action.amount, 0, maxFinalWager(s, player));
        return void advance(s, ctx);
      }
      if (s.step !== "wager" || s.live!.buzzed !== player) throw new AppError(409, TOO_LATE);
      s.live!.stake = wholeNumber(action.amount, 5, maxWager(s, player));
      return go(s, "answer", after(ctx, SECONDS.dailyDouble));
    }
    case "next": {
      if (s.step !== "result") return;
      if (!isHost && player !== s.picker) throw new AppError(403, "The host or the next picker can move on.");
      return leaveResult(s, ctx);
    }
    case "accept": {
      if (!isHost) throw new AppError(403, "Only the host can overrule an answer.");
      if (s.step === "done") {
        const f = s.finals[action.player];
        if (!f?.raw || f.ok || !(action.player in s.scores)) throw new AppError(409, "There's nothing to change.");
        f.ok = true;
        s.scores[action.player] += 2 * f.wager!;
        return;
      }
      const miss = s.step === "result" ? s.live!.attempts.find((a) => a.player === action.player && !a.ok && a.raw) : undefined;
      if (!miss || !(miss.player in s.scores)) throw new AppError(409, TOO_LATE);
      if (!s.live!.attempts.some((a) => a.ok) && ctx.players.includes(miss.player)) s.picker = miss.player;
      s.scores[miss.player] -= 2 * miss.delta;
      miss.ok = true;
      miss.delta = -miss.delta;
      return;
    }
    case "skipBoard": {
      if (!isHost) throw new AppError(403, "Only the host can skip ahead.");
      if (s.step !== "pick") throw new AppError(409, "Wait until the board is showing.");
      return endBoard(s, ctx);
    }
    default:
      throw new AppError(400, "Unknown move.");
  }
}

export interface GameView {
  step: Step;
  endsAt: number | null;
  boardNumber: number;
  boardCount: number;
  title: string;
  categories: { name: string; note?: string }[];
  values: number[];
  /** open[category][row] */
  open: boolean[][];
  picker: string;
  live: null | {
    c: number;
    r: number;
    category: string;
    note?: string;
    daily: boolean;
    /** Null while a Daily Double bet is being made. */
    text: string | null;
    stake: number;
    openAt: number;
    buzzed: string | null;
    attempts: Attempt[];
    answer: string | null;
  };
  /** The most you can bet right now, on a Daily Double or the Final. */
  maxWager: number;
  final: null | {
    category: string;
    text: string | null;
    answer: string | null;
    /** Players who have done the current part. */
    inIds: string[];
    you: { wager?: number; raw?: string };
    results: { player: string; wager: number; raw: string; ok: boolean }[];
  };
}

/** What one player may see: never an answer, a Daily Double or a rival's bet before its time. */
export function viewFor(s: GameState, player: string, ctx: Pick<Ctx, "boards" | "players">): GameView {
  const board = ctx.boards[s.boards[s.at].id];
  const done = new Set(s.boards[s.at].done);
  const live = s.live;
  const inFinal = s.step === "finalWager" || s.step === "finalAnswer" || s.step === "done";
  const final = ctx.boards[s.boards[s.boards.length - 1].id].final;
  const part = s.step === "finalWager" ? "wager" : "raw";
  return {
    step: s.step,
    endsAt: s.endsAt,
    boardNumber: s.at + 1,
    boardCount: s.boards.length,
    title: board.title,
    categories: board.categories.map(({ name, note }) => ({ name, note })),
    values: [0, 1, 2, 3, 4].map((r) => valueOf(s.at, r)),
    open: board.categories.map((_, c) => [0, 1, 2, 3, 4].map((r) => !done.has(cell(c, r)))),
    picker: s.picker,
    live: live && {
      c: live.c,
      r: live.r,
      category: board.categories[live.c].name,
      note: board.categories[live.c].note,
      daily: live.daily,
      text: s.step === "wager" ? null : board.categories[live.c].clues[live.r].text,
      stake: live.stake,
      openAt: live.openAt,
      buzzed: live.buzzed,
      attempts: live.attempts,
      answer: s.step === "result" ? board.categories[live.c].clues[live.r].answers[0] : null,
    },
    maxWager: s.step === "finalWager" ? maxFinalWager(s, player) : maxWager(s, player),
    final: inFinal
      ? {
          category: final.category,
          text: s.step === "finalWager" ? null : final.clue.text,
          answer: s.step === "done" ? final.clue.answers[0] : null,
          inIds: ctx.players.filter((p) => s.finals[p]?.[part] !== undefined),
          you: { wager: s.finals[player]?.wager, raw: s.finals[player]?.raw },
          results:
            s.step === "done"
              ? ctx.players.filter((p) => s.finals[p]).map((p) => ({ player: p, wager: s.finals[p].wager ?? 0, raw: s.finals[p].raw ?? "", ok: !!s.finals[p].ok }))
              : [],
        }
      : null,
  };
}
