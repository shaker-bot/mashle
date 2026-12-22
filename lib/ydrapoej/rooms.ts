import { randomInt } from "node:crypto";
import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Session } from "../auth";
import { bump, db, now, type Db, type Tx } from "../db";
import { lockMode, markUsed, resetUsed } from "../deal";
import { AppError } from "../errors";
import type { Phase } from "../game";
import { cached, shuffledSample } from "../modes/shared";
import { openRoom, requireMember, YDRAPOEJ, type PublicPlayer } from "../rooms";
import { act, advance, newGame, viewFor, type Action, type Ctx, type GameState, type GameView } from "./game";
import type { Board } from "./pack";
import { packItems, players, rooms, usedItems, ydrapoejGames } from "../schema";

export const MAX_BOARDS = 2;

export interface Settings {
  /** How many boards to play before the Final. */
  boards: number;
  /** Boards the host picked, in order. Any that are missing are dealt at random. */
  picks: string[];
}

export interface YdraState {
  code: string;
  phase: Phase;
  settings: Settings;
  /** Titles of the picked boards, for players who aren't looking at the list. */
  pickTitles: string[];
  players: PublicPlayer[];
  you: { id: string; isHost: boolean };
  /** Epoch milliseconds. */
  now: number;
  game: GameView | null;
}

export interface BoardInfo {
  id: string;
  kind: Board["kind"];
  title: string;
  blurb: string;
  categories: string[];
  played: boolean;
}

export function createYdraRoom(input: { name: unknown; password: unknown; createKey?: unknown }) {
  const settings: Settings = { boards: 1, picks: [] };
  // rooms.total_rounds belongs to the word games and must be 6 to 10; it isn't used here.
  return openRoom(input, YDRAPOEJ, 6, async (tx, code) => {
    await tx.insert(ydrapoejGames).values({ roomCode: code, settings });
  });
}

function loadBoard(id: string): Promise<Board> {
  return cached(`p:${YDRAPOEJ}:${id}`, async () => {
    const [row] = await db().select({ data: packItems.data }).from(packItems).where(and(eq(packItems.mode, YDRAPOEJ), eq(packItems.id, id)));
    if (!row) throw new Error(`Unknown board ${id}`);
    return { ...row.data, id } as Board;
  });
}

/** The game in progress (null in the lobby) and its settings. */
async function loadGame(conn: Db | Tx, code: string) {
  const [game] = await conn.select().from(ydrapoejGames).where(eq(ydrapoejGames.roomCode, code));
  return game;
}

async function context(conn: Db | Tx, code: string, state: GameState | null): Promise<Ctx> {
  const seats = await conn.select({ id: players.id }).from(players).where(eq(players.roomCode, code)).orderBy(asc(players.joinedAt), asc(players.id));
  // Not now(), which stays at the start of the transaction even if it had to wait for the lock.
  const [clock] = await conn.execute<{ ms: number }>(sql`select (extract(epoch from clock_timestamp()) * 1000)::float8 as ms`);
  const boards = await Promise.all((state?.boards ?? []).map((b) => loadBoard(b.id)));
  return { now: Math.round(clock.ms), players: seats.map((p) => p.id), boards: Object.fromEntries(boards.map((b) => [b.id, b])), rand: (n) => randomInt(n) };
}

const lockRoom = (tx: Tx, code: string) => tx.select({ code: rooms.code }).from(rooms).where(eq(rooms.code, code)).for("update");

/** Runs `change` on the game with the room locked, then saves it. */
async function withGame(code: string, change: (state: GameState, ctx: Ctx) => void) {
  await db().transaction(async (tx) => {
    const [room] = await lockRoom(tx, code);
    if (!room) throw new AppError(404, "This room has closed.");
    const row = await loadGame(tx, code);
    if (!row?.state) throw new AppError(409, "The game hasn't started.");
    const ctx = await context(tx, code, row.state);
    advance(row.state, ctx);
    change(row.state, ctx);
    await tx.update(ydrapoejGames).set({ state: row.state }).where(eq(ydrapoejGames.roomCode, code));
    await tx.update(rooms).set({ phase: row.state.step === "done" ? "finished" : "playing", updatedAt: now }).where(eq(rooms.code, code));
  });
}

export async function getYdraState(session: Session | null, rawCode: string): Promise<YdraState> {
  const { room, playerId, isHost } = await requireMember(session, rawCode, YDRAPOEJ);
  await db().update(players).set({ lastSeen: now }).where(eq(players.id, playerId));

  let row = await loadGame(db(), room.code);
  let ctx = await context(db(), room.code, row.state);
  // Try the clock on this copy first, so most polls never need the lock.
  if (row.state && advance(structuredClone(row.state), ctx)) {
    await withGame(room.code, () => {});
    row = await loadGame(db(), room.code);
    ctx = await context(db(), room.code, row.state);
  }
  const people = await db().select({ id: players.id, name: players.name, online: sql<boolean>`${players.lastSeen} > now() - interval '8 seconds'` })
    .from(players).where(eq(players.roomCode, room.code)).orderBy(asc(players.joinedAt), asc(players.id));
  const { settings, state } = row;
  return {
    code: room.code,
    phase: !state ? "lobby" : state.step === "done" ? "finished" : "playing",
    settings,
    pickTitles: await Promise.all(settings.picks.map(async (id) => (await loadBoard(id)).title)),
    players: people.map((p) => ({ ...p, score: state?.scores[p.id] ?? 0, isHost: p.id === room.hostId })),
    you: { id: playerId, isHost },
    now: ctx.now,
    game: state && viewFor(state, playerId, ctx),
  };
}

export async function ydraAct(session: Session | null, rawCode: string, input: Record<string, unknown>): Promise<YdraState> {
  const { room, playerId, isHost } = await requireMember(session, rawCode, YDRAPOEJ);
  const hostOnly = () => {
    if (!isHost) throw new AppError(403, "Only the host can do that.");
  };
  switch (input.type) {
    case "settings":
      hostOnly();
      await saveSettings(room.code, input);
      break;
    case "start":
      hostOnly();
      await start(room.code);
      break;
    case "again":
      hostOnly();
      await again(room.code);
      break;
    case "forgetPlayed":
      hostOnly();
      await db().transaction((tx) => resetUsed(tx, YDRAPOEJ));
      break;
    default:
      await withGame(room.code, (state, ctx) => act(state, playerId, isHost, input as unknown as Action, ctx));
  }
  return getYdraState(session, rawCode);
}

async function saveSettings(code: string, input: Record<string, unknown>) {
  const boards = Number(input.boards);
  if (!Number.isInteger(boards) || boards < 1 || boards > MAX_BOARDS) throw new AppError(400, `Play 1 to ${MAX_BOARDS} boards.`);
  const picks = Array.isArray(input.picks) ? [...new Set(input.picks.filter((p): p is string => typeof p === "string"))].slice(0, boards) : [];
  const known = await db().select({ id: packItems.id }).from(packItems)
    .where(and(eq(packItems.mode, YDRAPOEJ), eq(packItems.active, true), inArray(packItems.id, picks)));
  if (known.length !== picks.length) throw new AppError(400, "Pick a board from the list.");
  const saved = await db().update(ydrapoejGames).set({ settings: { boards, picks } })
    .where(and(eq(ydrapoejGames.roomCode, code), isNull(ydrapoejGames.state))).returning({ code: ydrapoejGames.roomCode });
  if (!saved.length) throw new AppError(409, "Settings are locked once the game starts.");
}

async function start(code: string) {
  await db().transaction(async (tx) => {
    await lockRoom(tx, code);
    const row = await loadGame(tx, code);
    if (row.state) throw new AppError(409, "The game has already started.");
    const ids = await dealBoards(tx, row.settings);
    const state = newGame(ids, await context(tx, code, null));
    await tx.update(ydrapoejGames).set({ state }).where(eq(ydrapoejGames.roomCode, code));
    await tx.update(rooms).set({ phase: "playing", ...bump }).where(eq(rooms.code, code));
  });
}

const sameItem = and(eq(usedItems.mode, packItems.mode), eq(usedItems.id, packItems.id));

/** The host's picks, topped up with random boards that haven't been played yet. Once all have, they start over. */
async function dealBoards(tx: Tx, settings: Settings): Promise<string[]> {
  await lockMode(tx, YDRAPOEJ);
  const all = await tx.select({ id: packItems.id, used: sql<boolean>`${usedItems.id} is not null` })
    .from(packItems).leftJoin(usedItems, sameItem)
    .where(and(eq(packItems.mode, YDRAPOEJ), eq(packItems.active, true)));
  if (all.length < settings.boards) throw new AppError(503, "No boards are loaded yet. Run npm run db:seed against this database.");
  const picks = settings.picks.filter((id) => all.some((b) => b.id === id));
  const need = settings.boards - picks.length;
  const rest = all.filter((b) => !picks.includes(b.id));
  const fresh = shuffledSample(rest.filter((b) => !b.used), need);
  if (fresh.length < need) {
    await tx.delete(usedItems).where(eq(usedItems.mode, YDRAPOEJ));
    fresh.push(...shuffledSample(rest.filter((b) => b.used), need - fresh.length));
  }
  const ids = [...picks, ...fresh.map((b) => b.id)];
  await markUsed(tx, YDRAPOEJ, ids);
  return ids;
}

async function again(code: string) {
  await db().transaction(async (tx) => {
    await lockRoom(tx, code);
    const row = await loadGame(tx, code);
    if (row.state?.step !== "done") throw new AppError(409, "Finish the game first.");
    await tx.update(ydrapoejGames).set({ state: null, settings: { boards: row.settings.boards, picks: [] } }).where(eq(ydrapoejGames.roomCode, code));
    await tx.update(rooms).set({ phase: "lobby", ...bump }).where(eq(rooms.code, code));
  });
}

/** Every board, for the host to choose from. Holds no clues. */
export async function listBoards(session: Session | null, rawCode: string): Promise<BoardInfo[]> {
  await requireMember(session, rawCode, YDRAPOEJ);
  const field = <T extends string>(name: string) => sql<T>`${packItems.data}->>${sql.raw(`'${name}'`)}`;
  return db().select({
    id: packItems.id, kind: field<BoardInfo["kind"]>("kind"), title: field("title"), blurb: field("blurb"),
    categories: sql<string[]>`(select jsonb_agg(c->>'name') from jsonb_array_elements(${packItems.data}->'categories') c)`,
    played: sql<boolean>`${usedItems.id} is not null`,
  }).from(packItems).leftJoin(usedItems, sameItem)
    .where(and(eq(packItems.mode, YDRAPOEJ), eq(packItems.active, true)))
    .orderBy(field("kind"), field("title"));
}
