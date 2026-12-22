import { randomInt } from "node:crypto";
import type postgres from "postgres";
import type { Session } from "../auth";
import { db } from "../db";
import { AppError } from "../errors";
import type { Phase } from "../game";
import { cached, shuffledSample } from "../modes/shared";
import { openRoom, requireMember, YDRAPOEJ, type PublicPlayer } from "../rooms";
import { act, advance, newGame, viewFor, type Action, type Ctx, type GameState, type GameView } from "./game";
import type { Board } from "./pack";

type Tx = postgres.TransactionSql;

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
    await tx`insert into ydrapoej_games (room_code, settings) values (${code}, ${tx.json(settings as unknown as postgres.JSONValue)})`;
  });
}

function loadBoard(id: string): Promise<Board> {
  return cached(`p:${YDRAPOEJ}:${id}`, async () => {
    const [row] = await db()<{ data: Omit<Board, "id"> }[]>`select data from pack_items where mode = ${YDRAPOEJ} and id = ${id}`;
    if (!row) throw new Error(`Unknown board ${id}`);
    return { ...row.data, id };
  });
}

async function context(sql: postgres.Sql | Tx, code: string, state: GameState | null): Promise<Ctx> {
  const players = await sql<{ id: string }[]>`select id from players where room_code = ${code} order by joined_at, id`;
  // Not now(), which stays at the start of the transaction even if it had to wait for the lock.
  const [{ now }] = await sql<{ now: number }[]>`select (extract(epoch from clock_timestamp()) * 1000)::float8 as now`;
  const boards = await Promise.all((state?.boards ?? []).map((b) => loadBoard(b.id)));
  return { now: Math.round(now), players: players.map((p) => p.id), boards: Object.fromEntries(boards.map((b) => [b.id, b])), rand: (n) => randomInt(n) };
}

/** Runs `change` on the game with the room locked, then saves it. */
async function withGame(code: string, change: (state: GameState, ctx: Ctx) => void) {
  await db().begin(async (tx) => {
    const [room] = await tx`select code from rooms where code = ${code} for update`;
    if (!room) throw new AppError(404, "This room has closed.");
    const [row] = await tx<{ state: GameState | null }[]>`select state from ydrapoej_games where room_code = ${code}`;
    if (!row?.state) throw new AppError(409, "The game hasn't started.");
    const ctx = await context(tx, code, row.state);
    advance(row.state, ctx);
    change(row.state, ctx);
    await tx`update ydrapoej_games set state = ${tx.json(row.state as unknown as postgres.JSONValue)} where room_code = ${code}`;
    await tx`update rooms set phase = ${row.state.step === "done" ? "finished" : "playing"}, updated_at = now() where code = ${code}`;
  });
}

export async function getYdraState(session: Session | null, rawCode: string): Promise<YdraState> {
  const { sql, room, playerId, isHost } = await requireMember(session, rawCode, YDRAPOEJ);
  await sql`update players set last_seen = now() where id = ${playerId}`;
  const load = async () => (await sql<{ settings: Settings; state: GameState | null }[]>`select settings, state from ydrapoej_games where room_code = ${room.code}`)[0];
  let row = await load();
  let ctx = await context(sql, room.code, row.state);
  // Try the clock on this copy first, so most polls never need the lock.
  if (row.state && advance(structuredClone(row.state), ctx)) {
    await withGame(room.code, () => {});
    row = await load();
    ctx = await context(sql, room.code, row.state);
  }
  const people = await sql<{ id: string; name: string; online: boolean }[]>`
    select id, name, (last_seen > now() - interval '8 seconds') as online
    from players where room_code = ${room.code} order by joined_at, id`;
  const { settings, state } = row;
  return {
    code: room.code,
    phase: !state ? "lobby" : state.step === "done" ? "finished" : "playing",
    settings,
    pickTitles: await Promise.all(settings.picks.map(async (id) => (await loadBoard(id)).title)),
    players: people.map((p) => ({ ...p, score: state?.scores[p.id] ?? 0, isHost: p.id === room.host_id })),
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
      await db().begin(async (tx) => {
        await lockDeal(tx);
        await tx`delete from used_items where mode = ${YDRAPOEJ}`;
      });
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
  const sql = db();
  const known = await sql<{ id: string }[]>`select id from pack_items where mode = ${YDRAPOEJ} and active and id = any(${picks})`;
  if (known.length !== picks.length) throw new AppError(400, "Pick a board from the list.");
  const saved = await sql`
    update ydrapoej_games set settings = ${sql.json({ boards, picks })} where room_code = ${code} and state is null returning room_code`;
  if (!saved.length) throw new AppError(409, "Settings are locked once the game starts.");
}

/** The same lock lib/deal.ts takes, so two rooms starting together can't be dealt the same random board. */
async function lockDeal(tx: Tx) {
  await tx`select pg_advisory_xact_lock(7331004, hashtext(${YDRAPOEJ}))`;
}

async function start(code: string) {
  await db().begin(async (tx) => {
    await tx`select code from rooms where code = ${code} for update`;
    const [row] = await tx<{ settings: Settings; state: GameState | null }[]>`select settings, state from ydrapoej_games where room_code = ${code}`;
    if (row.state) throw new AppError(409, "The game has already started.");
    const ids = await dealBoards(tx, row.settings);
    const state = newGame(ids, await context(tx, code, null));
    await tx`update ydrapoej_games set state = ${tx.json(state as unknown as postgres.JSONValue)} where room_code = ${code}`;
    await tx`update rooms set phase = 'playing', version = version + 1, updated_at = now() where code = ${code}`;
  });
}

/** The host's picks, topped up with random boards that haven't been played yet. Once all have, they start over. */
async function dealBoards(tx: Tx, settings: Settings): Promise<string[]> {
  await lockDeal(tx);
  const all = await tx<{ id: string; used: boolean }[]>`
    select i.id, (u.id is not null) as used from pack_items i
    left join used_items u on u.mode = i.mode and u.id = i.id
    where i.mode = ${YDRAPOEJ} and i.active`;
  if (all.length < settings.boards) throw new AppError(503, "No boards are loaded yet. Run npm run db:seed against this database.");
  const picks = settings.picks.filter((id) => all.some((b) => b.id === id));
  const need = settings.boards - picks.length;
  const rest = all.filter((b) => !picks.includes(b.id));
  const fresh = shuffledSample(rest.filter((b) => !b.used), need);
  if (fresh.length < need) {
    await tx`delete from used_items where mode = ${YDRAPOEJ}`;
    fresh.push(...shuffledSample(rest.filter((b) => b.used), need - fresh.length));
  }
  const ids = [...picks, ...fresh.map((b) => b.id)];
  await tx`
    insert into used_items (mode, id) select ${YDRAPOEJ}, unnest(${ids}::text[])
    on conflict (mode, id) do update set used_at = now()`;
  return ids;
}

async function again(code: string) {
  await db().begin(async (tx) => {
    await tx`select code from rooms where code = ${code} for update`;
    const [row] = await tx<{ settings: Settings; state: GameState | null }[]>`select settings, state from ydrapoej_games where room_code = ${code}`;
    if (row.state?.step !== "done") throw new AppError(409, "Finish the game first.");
    await tx`update ydrapoej_games set state = null, settings = ${tx.json({ boards: row.settings.boards, picks: [] })} where room_code = ${code}`;
    await tx`update rooms set phase = 'lobby', version = version + 1, updated_at = now() where code = ${code}`;
  });
}

/** Every board, for the host to choose from. Holds no clues. */
export async function listBoards(session: Session | null, rawCode: string): Promise<BoardInfo[]> {
  const { sql } = await requireMember(session, rawCode, YDRAPOEJ);
  return sql<BoardInfo[]>`
    select i.id, i.data->>'kind' as kind, i.data->>'title' as title, i.data->>'blurb' as blurb,
      (select jsonb_agg(c->>'name') from jsonb_array_elements(i.data->'categories') c) as categories,
      (u.id is not null) as played
    from pack_items i left join used_items u on u.mode = i.mode and u.id = i.id
    where i.mode = ${YDRAPOEJ} and i.active
    order by i.data->>'kind', i.data->>'title'`;
}
