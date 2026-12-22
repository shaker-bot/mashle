import { randomInt, randomUUID } from "node:crypto";
import { and, asc, eq, gt, lt, not, sql } from "drizzle-orm";
import { bump, db, now, type Tx } from "./db";
import { joinAttempts, players, rooms, type AnyMode } from "./schema";
import { hashPassword, issueToken, verifyPassword, type Session } from "./auth";
import { questionCounts, resetUsed, type QuestionCount } from "./deal";
import { AppError } from "./errors";
import { advanceIfDue, backToLobby, beginGame, makeMove, roundViews, skipReveal, submitAnswer, type RevealView, type RoundView } from "./play";
import { MAX_PLAYERS, MAX_ROUNDS, MIN_ROUNDS, MODES, type Mode, type Phase } from "./game";

// No 0/O, 1/I/L, so codes are easy to read out loud.
const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 5;
const MAX_FAILED_JOINS = 8;
const FAILED_JOIN_WINDOW_MIN = 10;
const ROOM_TTL_HOURS = 24;

/** Ydrapoej shares rooms, passwords and seats with the word games, but has its own pages and rules (lib/ydrapoej). */
export const YDRAPOEJ = "ydrapoej";
type RoomKind = "words" | typeof YDRAPOEJ;
const kindOfRoom = (mode: AnyMode): RoomKind => (mode === YDRAPOEJ ? YDRAPOEJ : "words");

export interface PublicPlayer {
  id: string;
  name: string;
  score: number;
  isHost: boolean;
  online: boolean;
}

export interface RoomState {
  code: string;
  mode: Mode;
  totalRounds: number;
  phase: Phase;
  currentRound: number;
  phaseEndsAt: string | null;
  version: number;
  serverNow: string;
  players: PublicPlayer[];
  you: { id: string; isHost: boolean };
  round: RoundView | null;
  reveal: RevealView | null;
}

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function newCode(): string {
  let s = "";
  for (let i = 0; i < CODE_LENGTH; i++) s += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  return s;
}

export function cleanName(raw: unknown): string {
  const name = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (name.length < 1 || name.length > 20) throw new AppError(400, "Pick a name between 1 and 20 characters.");
  return name;
}

function cleanPassword(raw: unknown): string {
  const pw = typeof raw === "string" ? raw : "";
  if (pw.length < 4 || pw.length > 64) throw new AppError(400, "The room password needs 4 to 64 characters.");
  return pw;
}

function cleanMode(raw: unknown): Mode {
  if (!MODES.includes(raw as Mode)) throw new AppError(400, "Choose a game mode.");
  return raw as Mode;
}

function cleanRounds(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < MIN_ROUNDS || n > MAX_ROUNDS)
    throw new AppError(400, `Rounds must be between ${MIN_ROUNDS} and ${MAX_ROUNDS}.`);
  return n;
}

export interface CreateRoomInput {
  name: unknown;
  password: unknown;
  mode: unknown;
  rounds: unknown;
  createKey?: unknown;
}

export async function createRoom(input: CreateRoomInput) {
  return openRoom(input, cleanMode(input.mode), cleanRounds(input.rounds));
}

/** Creates a room with its host in it. `setup` can add more rows in the same transaction. */
export async function openRoom(
  input: Pick<CreateRoomInput, "name" | "password" | "createKey">,
  mode: AnyMode,
  rounds: number,
  setup?: (tx: Tx, code: string) => Promise<void>,
) {
  const requiredKey = process.env.CREATE_ROOM_KEY;
  if (requiredKey && input.createKey !== requiredKey) throw new AppError(403, "That host key isn't right.");

  const name = cleanName(input.name);
  const password = cleanPassword(input.password);
  const passwordHash = await hashPassword(password);

  // Old rooms are cleared out here so the database never needs a cron job.
  await db().delete(rooms).where(lt(rooms.updatedAt, sql`now() - make_interval(hours => ${ROOM_TTL_HOURS})`));
  await db().delete(joinAttempts).where(lt(joinAttempts.at, sql`now() - interval '1 day'`));

  const playerId = randomUUID();
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newCode();
    const created = await db().transaction(async (tx) => {
      const added = await tx.insert(rooms).values({ code, passwordHash, mode, totalRounds: rounds, hostId: playerId })
        .onConflictDoNothing({ target: rooms.code }).returning({ code: rooms.code });
      if (added.length === 0) return false;
      await tx.insert(players).values({ id: playerId, roomCode: code, name });
      await setup?.(tx, code);
      return true;
    });
    if (created) return { code, playerId, token: issueToken({ room: code, player: playerId }) };
  }
  throw new AppError(503, "Couldn't find a free room code. Try again.");
}

export async function joinRoom(rawCode: string, input: { name: unknown; password: unknown }) {
  const code = normalizeCode(rawCode);
  const name = cleanName(input.name);
  const password = typeof input.password === "string" ? input.password : "";

  const failures = await db().$count(joinAttempts, and(
    eq(joinAttempts.roomCode, code), not(joinAttempts.ok), gt(joinAttempts.at, sql`now() - make_interval(mins => ${FAILED_JOIN_WINDOW_MIN})`),
  ));
  if (failures >= MAX_FAILED_JOINS)
    throw new AppError(429, "Too many wrong passwords for this room. Wait a few minutes and try again.");

  const [room] = await db().select({ passwordHash: rooms.passwordHash, phase: rooms.phase, mode: rooms.mode }).from(rooms).where(eq(rooms.code, code));
  // Same message for a missing room and a wrong password, so codes can't be probed.
  const ok = room ? await verifyPassword(password, room.passwordHash) : false;
  await db().insert(joinAttempts).values({ roomCode: code, ok });
  if (!room || !ok) throw new AppError(401, "That room code and password don't match.");

  const kind = kindOfRoom(room.mode);

  // Rejoining with the same name (new device, cleared browser) takes back that seat.
  const [existing] = await db().select({ id: players.id }).from(players)
    .where(and(eq(players.roomCode, code), eq(sql`lower(${players.name})`, sql`lower(${name})`)));
  if (existing) {
    await db().update(players).set({ lastSeen: now }).where(eq(players.id, existing.id));
    return { code, kind, playerId: existing.id, token: issueToken({ room: code, player: existing.id }) };
  }

  if (room.phase !== "lobby") throw new AppError(409, "This game has already started. Ask the host to start a new room.");

  const playerId = randomUUID();
  const inserted = await db().transaction(async (tx) => {
    await tx.select({ code: rooms.code }).from(rooms).where(eq(rooms.code, code)).for("update");
    if ((await tx.$count(players, eq(players.roomCode, code))) >= MAX_PLAYERS) return false;
    await tx.insert(players).values({ id: playerId, roomCode: code, name });
    await tx.update(rooms).set(bump).where(eq(rooms.code, code));
    return true;
  });
  if (!inserted) throw new AppError(409, `This room is full (${MAX_PLAYERS} players).`);
  return { code, kind, playerId, token: issueToken({ room: code, player: playerId }) };
}

/** Checks that this player is in the room, and that it's the kind of room the caller is for. */
export async function requireMember(session: Session | null, rawCode: string, kind: RoomKind | "any" = "words") {
  const code = normalizeCode(rawCode);
  if (!session || session.room !== code) throw new AppError(401, "Join this room first.");
  const [room] = await db().select().from(rooms).where(eq(rooms.code, code));
  if (!room) throw new AppError(404, "This room has closed.");
  if (kind !== "any" && kindOfRoom(room.mode) !== kind) throw new AppError(421, "This room is playing a different game.");
  const [me] = await db().select({ id: players.id }).from(players).where(and(eq(players.id, session.player), eq(players.roomCode, code)));
  if (!me) throw new AppError(401, "You're no longer in this room. Join again.");
  return { room, playerId: me.id, isHost: room.hostId === me.id };
}

/** requireMember for the word games, whose rooms always have one of their modes. */
async function requireWordsMember(session: Session | null, rawCode: string) {
  const { room, ...rest } = await requireMember(session, rawCode);
  return { ...rest, room: { ...room, mode: room.mode as Mode } };
}

export async function getRoomState(session: Session | null, rawCode: string): Promise<RoomState> {
  await advanceIfDue(normalizeCode(rawCode));
  const { room, playerId, isHost } = await requireWordsMember(session, rawCode);
  await db().update(players).set({ lastSeen: now }).where(eq(players.id, playerId));
  const seats = await db().select({
    id: players.id, name: players.name, score: players.score,
    online: sql<boolean>`${players.lastSeen} > now() - interval '8 seconds'`,
    now: now.mapWith(players.lastSeen),
  }).from(players).where(eq(players.roomCode, room.code)).orderBy(asc(players.joinedAt));
  const views = await roundViews(room.code, room.mode, room.phase, room.currentRound, room.plan, playerId, room.stage);
  return {
    code: room.code,
    mode: room.mode,
    totalRounds: room.totalRounds,
    phase: room.phase,
    currentRound: room.currentRound,
    phaseEndsAt: room.phaseEndsAt ? room.phaseEndsAt.toISOString() : null,
    version: room.version,
    serverNow: (seats[0]?.now ?? new Date()).toISOString(),
    players: seats.map(({ now: _, ...p }) => ({ ...p, isHost: p.id === room.hostId })),
    you: { id: playerId, isHost },
    ...views,
  };
}

export async function updateSettings(session: Session | null, rawCode: string, input: { mode?: unknown; rounds?: unknown }) {
  const { room, isHost } = await requireWordsMember(session, rawCode);
  if (!isHost) throw new AppError(403, "Only the host can change the settings.");
  if (room.phase !== "lobby") throw new AppError(409, "Settings are locked once the game starts.");
  const mode = input.mode === undefined ? room.mode : cleanMode(input.mode);
  const rounds = input.rounds === undefined ? room.totalRounds : cleanRounds(input.rounds);
  await db().update(rooms).set({ mode, totalRounds: rounds, ...bump }).where(eq(rooms.code, room.code));
}

export async function startGame(session: Session | null, rawCode: string) {
  const { room, isHost } = await requireWordsMember(session, rawCode);
  if (!isHost) throw new AppError(403, "Only the host can start the game.");
  await db().transaction(async (tx) => {
    const [locked] = await tx.select().from(rooms).where(eq(rooms.code, room.code)).for("update");
    if (locked.phase !== "lobby") throw new AppError(409, "The game has already started.");
    await beginGame(tx, room.code, locked.mode as Mode, locked.totalRounds);
  });
}

/** How many of the room's mode's questions haven't come up yet, across every room on the site. */
export async function questionsLeft(session: Session | null, rawCode: string): Promise<QuestionCount> {
  const { room } = await requireWordsMember(session, rawCode);
  return (await questionCounts(db()))[room.mode];
}

/** Makes every question of the room's mode available again, for every room on the site. */
export async function resetQuestions(session: Session | null, rawCode: string) {
  const { room, isHost } = await requireWordsMember(session, rawCode);
  if (!isHost) throw new AppError(403, "Only the host can reset the questions.");
  if (room.phase !== "lobby") throw new AppError(409, "Go back to the lobby to reset the questions.");
  await db().transaction((tx) => resetUsed(tx, room.mode));
}

export async function answer(session: Session | null, rawCode: string, input: { round?: unknown; answer?: unknown }) {
  const { room, playerId } = await requireWordsMember(session, rawCode);
  await submitAnswer(room.code, room.mode, playerId, input.round, input.answer);
}

export async function move(session: Session | null, rawCode: string, input: { round?: unknown; stage?: unknown; input?: unknown }) {
  const { room, playerId } = await requireWordsMember(session, rawCode);
  return makeMove(room.code, room.mode, playerId, input.round, input.stage, input.input);
}

export async function nextRound(session: Session | null, rawCode: string) {
  const { room, isHost } = await requireWordsMember(session, rawCode);
  if (!isHost) throw new AppError(403, "Only the host can skip ahead.");
  await skipReveal(room.code);
}

export async function returnToLobby(session: Session | null, rawCode: string) {
  const { room, isHost } = await requireWordsMember(session, rawCode);
  if (!isHost) throw new AppError(403, "Only the host can do that.");
  if (room.phase !== "finished") throw new AppError(409, "Finish the game first.");
  await backToLobby(room.code);
}

export async function leaveRoom(session: Session | null, rawCode: string) {
  const { room, playerId, isHost } = await requireMember(session, rawCode, "any");
  await db().transaction(async (tx) => {
    await tx.delete(players).where(eq(players.id, playerId));
    const thisRoom = eq(rooms.code, room.code);
    if (isHost) {
      // Hand the room to whoever joined next; close it if nobody is left.
      const [next] = await tx.select({ id: players.id }).from(players).where(eq(players.roomCode, room.code)).orderBy(asc(players.joinedAt)).limit(1);
      if (next) await tx.update(rooms).set({ hostId: next.id, ...bump }).where(thisRoom);
      else await tx.delete(rooms).where(thisRoom);
    } else {
      await tx.update(rooms).set(bump).where(thisRoom);
    }
  });
}

export async function kickPlayer(session: Session | null, rawCode: string, targetId: unknown) {
  const { room, playerId, isHost } = await requireMember(session, rawCode, "any");
  if (!isHost) throw new AppError(403, "Only the host can remove players.");
  if (typeof targetId !== "string" || !/^[0-9a-f-]{36}$/i.test(targetId) || targetId === playerId) throw new AppError(400, "Pick another player to remove.");
  await db().delete(players).where(and(eq(players.id, targetId), eq(players.roomCode, room.code)));
  await db().update(rooms).set(bump).where(eq(rooms.code, room.code));
}
