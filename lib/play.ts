import { and, asc, count, countDistinct, eq, isNotNull, sql, type SQL } from "drizzle-orm";
import { bump, db, now, secondsFromNow, type Db, type Tx } from "./db";
import { dealItems } from "./deal";
import { AppError } from "./errors";
import { MODE_META, type Mode, type Phase } from "./game";
import { engineFor, type Move, type Submission } from "./modes";
import { kickoffKrillionJudge, prepareKrillionScoring } from "./modes/krillion-judge";
import { answers, moves, players, rooms } from "./schema";

/** Seconds the answers stay on screen before the next round starts on its own, unless the mode sets its own. */
export const REVEAL_SECONDS = 15;
/** Extra seconds after the visible deadline for a late network request to still count. */
const GRACE_SECONDS = 2;

/** A room playing one of the word games. */
type Room = typeof rooms.$inferSelect & { mode: Mode };

export async function beginGame(tx: Tx, code: string, mode: Mode, totalRounds: number) {
  const plan = await dealItems(tx, mode, totalRounds);
  await tx.delete(answers).where(eq(answers.roomCode, code));
  await tx.delete(moves).where(eq(moves.roomCode, code));
  await tx.update(players).set({ score: 0 }).where(eq(players.roomCode, code));
  await tx.update(rooms).set({ ...startOfRound(mode, 1), plan, ...bump }).where(eq(rooms.code, code));
}

const startOfRound = (mode: Mode, round: number) => ({
  phase: "playing" as const, currentRound: round, stage: 0, roundStartedAt: now, phaseEndsAt: secondsFromNow(stageSeconds(mode, 0) + 1),
});

export function stageSeconds(mode: Mode, stage: number): number {
  return MODE_META[mode].stages[stage] ?? MODE_META[mode].stages[0];
}

const msIntoRound = (at: typeof moves.at | typeof answers.submittedAt) =>
  sql<number>`(extract(epoch from (${at} - ${rooms.roundStartedAt})) * 1000)::int`;

/** Every player's answer and moves for a round, including players who haven't answered. */
async function submissions(conn: Db | Tx, code: string, round: number): Promise<Submission[]> {
  const rows = await conn
    .select({ playerId: players.id, raw: answers.raw, ms: msIntoRound(answers.submittedAt) })
    .from(players)
    .innerJoin(rooms, eq(rooms.code, players.roomCode))
    .leftJoin(answers, and(eq(answers.playerId, players.id), eq(answers.roomCode, players.roomCode), eq(answers.round, round)))
    .where(eq(players.roomCode, code))
    .orderBy(asc(players.joinedAt));
  const made = await conn
    .select({ playerId: moves.playerId, stage: moves.stage, seq: moves.seq, raw: moves.raw, result: moves.result, final: moves.final, ms: msIntoRound(moves.at) })
    .from(moves)
    .innerJoin(rooms, eq(rooms.code, moves.roomCode))
    .where(and(eq(moves.roomCode, code), eq(moves.round, round)))
    .orderBy(asc(moves.at), asc(moves.seq));
  const byPlayer = new Map<string, Move[]>();
  for (const { playerId, ...m } of made) byPlayer.set(playerId, [...(byPlayer.get(playerId) ?? []), m]);
  return rows.map((r) => ({ playerId: r.playerId, raw: r.raw, ms: r.raw === null ? null : r.ms, moves: byPlayer.get(r.playerId) ?? [] }));
}

async function scoreCurrentRound(tx: Tx, room: Room) {
  const engine = engineFor(room.mode)!;
  const itemId = room.plan![room.currentRound - 1];
  const scored = await engine.score(itemId, await submissions(tx, room.code, room.currentRound));
  for (const { playerId, points, detail } of scored) {
    await tx.insert(answers).values({ roomCode: room.code, round: room.currentRound, playerId, points, detail })
      .onConflictDoUpdate({ target: [answers.roomCode, answers.round, answers.playerId], set: { points, detail } });
    if (points) await tx.update(players).set({ score: sql`${players.score} + ${points}` }).where(eq(players.id, playerId));
  }
}

/**
 * Moves the game along when a deadline has passed or everyone has answered. Called on every read and write,
 * so the game needs no background worker. The row lock makes sure a round is only scored once.
 */
export async function advance(code: string) {
  await prepareKrillionScoring(code);
  for (let step = 0; step < 3; step++) {
    const moved = await db().transaction(async (tx) => {
      const locked = await lockRoom(tx, code);
      if (!locked) return false;
      const { room, due, allIn } = locked;
      const update = (values: Partial<Omit<typeof rooms.$inferInsert, "phaseEndsAt">>, phaseEndsAt: SQL | null) =>
        tx.update(rooms).set({ ...values, phaseEndsAt, ...bump }).where(eq(rooms.code, code));

      if (room.phase === "playing" && (due || allIn)) {
        if (room.stage + 1 < MODE_META[room.mode].stages.length) {
          await update({ stage: room.stage + 1 }, secondsFromNow(stageSeconds(room.mode, room.stage + 1) + 1));
        } else {
          await scoreCurrentRound(tx, room);
          await update({ phase: "reveal" }, secondsFromNow(MODE_META[room.mode].revealSeconds ?? REVEAL_SECONDS));
        }
        return true;
      }
      if (room.phase === "reveal" && due) {
        if (room.currentRound >= room.totalRounds) await update({ phase: "finished" }, null);
        else await tx.update(rooms).set({ ...startOfRound(room.mode, room.currentRound + 1), ...bump }).where(eq(rooms.code, code));
        return true;
      }
      return false;
    });
    if (!moved) return;
  }
}

/** Locks the room, and says whether its deadline has passed and whether everyone has finished the current stage. */
async function lockRoom(tx: Tx, code: string) {
  const seated = tx.select({ n: count() }).from(players).where(eq(players.roomCode, rooms.code));
  const answered = tx.select({ n: count() }).from(answers).where(and(eq(answers.roomCode, rooms.code), eq(answers.round, rooms.currentRound)));
  const done = tx.select({ n: countDistinct(moves.playerId) }).from(moves)
    .where(and(eq(moves.roomCode, rooms.code), eq(moves.round, rooms.currentRound), eq(moves.stage, rooms.stage), eq(moves.final, true)));
  const [row] = await tx.select({
    room: rooms,
    due: sql<boolean>`coalesce(now() >= ${rooms.phaseEndsAt}, false)`,
    allIn: sql<boolean>`case when ${rooms.stage} = 0 then ${answered} else ${done} end >= ${seated}`,
  }).from(rooms).where(eq(rooms.code, code)).for("update");
  return row && { ...row, room: row.room as Room };
}

/** Cheap check so most polls skip the lock entirely. */
export async function advanceIfDue(code: string) {
  const [r] = await db().select({ due: sql<boolean>`${rooms.phase} in ('playing', 'reveal') and now() >= ${rooms.phaseEndsAt}` }).from(rooms).where(eq(rooms.code, code));
  if (r?.due) await advance(code);
}

function cleanText(mode: Mode, raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ").slice(0, MODE_META[mode].maxAnswerLength) : "";
  if (!text) throw new AppError(400, "Type an answer first.");
  return text;
}

export async function submitAnswer(code: string, mode: Mode, playerId: string, round: unknown, raw: unknown) {
  const text = cleanText(mode, raw);
  // Reads the room and writes the answer in one statement, so the round can't end in between.
  const inserted = await db().insert(answers).select(
    db().select({
      roomCode: rooms.code, round: rooms.currentRound, playerId: sql<string>`${playerId}::uuid`.as("player_id"), raw: sql<string>`${text}::text`.as("raw"),
      points: sql<number>`null::int`.as("points"), detail: sql`null::jsonb`.as("detail"), submittedAt: sql<Date>`now()`.as("submitted_at"),
    }).from(rooms).where(and(
      eq(rooms.code, code), eq(rooms.phase, "playing"), eq(rooms.currentRound, Number(round)), eq(rooms.stage, 0),
      sql`now() <= ${rooms.phaseEndsAt} + make_interval(secs => ${GRACE_SECONDS})`,
    )),
  ).onConflictDoNothing().returning({ round: answers.round });
  if (inserted.length === 0) {
    const existing = await db().$count(answers, and(eq(answers.roomCode, code), eq(answers.round, Number(round)), eq(answers.playerId, playerId), isNotNull(answers.raw)));
    throw new AppError(409, existing ? "You've already answered this round." : "Time's up for this round.");
  }
  if (mode === "krillion") await kickoffKrillionJudge(code, Number(round), text);
  await advance(code);
}

/**
 * A guess, check or vote during a round, for modes with ModeEngine.move. Returns the engine's result for the
 * player straight away. Moves from one player are handled one at a time, so the engine sees an up-to-date history.
 */
export async function makeMove(code: string, mode: Mode, playerId: string, round: unknown, stage: unknown, raw: unknown) {
  const engine = engineFor(mode);
  if (!engine?.move) throw new AppError(400, "This mode doesn't take moves.");
  const text = cleanText(mode, raw);
  const outcome = await db().transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${code + ":" + playerId}))`);
    const [room] = await tx.select({
      plan: rooms.plan, currentRound: rooms.currentRound, stage: rooms.stage,
      open: sql<boolean>`${rooms.phase} = 'playing' and now() <= ${rooms.phaseEndsAt} + make_interval(secs => ${GRACE_SECONDS})`,
    }).from(rooms).where(eq(rooms.code, code));
    if (!room?.open || room.currentRound !== Number(round)) throw new AppError(409, "Time's up for this round.");
    if (room.stage !== Number(stage ?? 0)) throw new AppError(409, "This part of the round is over.");
    const everyone = await submissions(tx, code, room.currentRound);
    const me = everyone.find((s) => s.playerId === playerId);
    if (!me) throw new AppError(401, "You're no longer in this room. Join again.");
    const mine = (me.moves ?? []).filter((m) => m.stage === room.stage);
    if (room.stage === 0 && me.raw !== null) throw new AppError(409, "You've already locked in this round.");
    if (room.stage > 0 && mine.some((m) => m.final)) throw new AppError(409, "You're already done with this part.");
    const out = await engine.move!(room.plan![room.currentRound - 1], { stage: room.stage, playerId, raw: text, mine, everyone });
    if (out.store !== false) {
      await tx.insert(moves).values({
        roomCode: code, round: room.currentRound, playerId, stage: room.stage, seq: mine.length, raw: text, result: out.result, final: room.stage > 0 && !!out.done,
      });
    }
    if (room.stage === 0 && out.lockIn !== undefined) {
      await tx.insert(answers).values({
        roomCode: code, round: room.currentRound, playerId, raw: out.lockIn.slice(0, MODE_META[mode].maxAnswerLength) || "-",
      }).onConflictDoNothing();
    }
    return out;
  });
  if ((outcome.lockIn !== undefined && Number(stage ?? 0) === 0) || outcome.done) await advance(code);
  return outcome.result;
}

/** Host skips the rest of the reveal and starts the next round now. */
export async function skipReveal(code: string) {
  await db().update(rooms).set({ phaseEndsAt: now }).where(and(eq(rooms.code, code), eq(rooms.phase, "reveal")));
  await advance(code);
}

/** Host sends everyone back to the lobby with scores cleared, keeping the room and its players. */
export async function backToLobby(code: string) {
  await db().transaction(async (tx) => {
    await tx.delete(answers).where(eq(answers.roomCode, code));
    await tx.delete(moves).where(eq(moves.roomCode, code));
    await tx.update(players).set({ score: 0 }).where(eq(players.roomCode, code));
    await tx.update(rooms).set({ phase: "lobby", currentRound: 0, stage: 0, plan: null, phaseEndsAt: null, ...bump }).where(eq(rooms.code, code));
  });
}

export interface RoundView {
  number: number;
  /** 0 while answering; 1 or more in a later stage such as a vote. */
  stage: number;
  /** Length of the current stage in seconds. */
  stageSeconds: number;
  prompt: Record<string, unknown>;
  /** Extra data for this player only (their guesses so far, a ballot), from ModeEngine.view. */
  mine: Record<string, unknown>;
  answeredCount: number;
  answeredIds: string[];
  yourAnswer: string | null;
}

export interface RevealView {
  number: number;
  prompt: Record<string, unknown>;
  results: { playerId: string; raw: string | null; points: number; detail: Record<string, unknown> }[];
  extra: Record<string, unknown>;
}

export async function roundViews(code: string, mode: Mode, phase: Phase, round: number, plan: string[] | null, playerId: string, stage = 0) {
  const engine = engineFor(mode);
  if (!engine || !plan || round < 1) return { round: null, reveal: null };
  const itemId = plan[round - 1];
  const rows = await db().select({ playerId: answers.playerId, raw: answers.raw, points: answers.points, detail: answers.detail })
    .from(answers).where(and(eq(answers.roomCode, code), eq(answers.round, round)));
  if (phase === "playing") {
    const mine = rows.find((r) => r.playerId === playerId);
    let answeredIds = rows.map((r) => r.playerId);
    let view: Record<string, unknown> = {};
    if (stage > 0 || engine.view) {
      const everyone = await submissions(db(), code, round);
      if (stage > 0) answeredIds = everyone.filter((s) => s.moves?.some((m) => m.stage === stage && m.final)).map((s) => s.playerId);
      if (engine.view) view = await engine.view(itemId, { stage, playerId, everyone });
    }
    const round_: RoundView = {
      number: round,
      stage,
      stageSeconds: stageSeconds(mode, stage),
      prompt: await engine.prompt(itemId),
      mine: view,
      answeredCount: answeredIds.length,
      answeredIds,
      yourAnswer: mine?.raw ?? null,
    };
    return { round: round_, reveal: null };
  }
  if (phase === "reveal" || phase === "finished") {
    const results = rows.map((r) => ({ playerId: r.playerId, raw: r.raw, points: r.points ?? 0, detail: r.detail ?? {} }));
    const reveal: RevealView = {
      number: round,
      prompt: await engine.prompt(itemId),
      results,
      extra: await engine.revealExtra(itemId, results.map((r) => ({ playerId: r.playerId, points: r.points, detail: r.detail }))),
    };
    return { round: null, reveal };
  }
  return { round: null, reveal: null };
}
