import type postgres from "postgres";
import { db } from "./db";
import { AppError } from "./errors";
import { SECONDS_PER_ROUND, type Mode, type Phase } from "./game";
import { engineFor } from "./modes";

/** Seconds the answers stay on screen before the next round starts on its own. */
export const REVEAL_SECONDS = 15;
/** Extra seconds after the visible deadline for a late network request to still count. */
const GRACE_SECONDS = 2;
const MAX_ANSWER_LENGTH = 60;

interface LockedRoom {
  code: string;
  mode: Mode;
  total_rounds: number;
  phase: Phase;
  current_round: number;
  phase_ends_at: Date | null;
  plan: string[] | null;
  due: boolean;
  all_in: boolean;
}

type Tx = postgres.TransactionSql;

export async function beginGame(tx: Tx, code: string, mode: Mode, totalRounds: number) {
  const engine = engineFor(mode);
  if (!engine) throw new AppError(409, "This mode isn't playable yet.");
  const plan = await engine.pick(totalRounds);
  await tx`delete from answers where room_code = ${code}`;
  await tx`update players set score = 0 where room_code = ${code}`;
  await tx`
    update rooms set phase = 'playing', current_round = 1, plan = ${tx.json(plan)},
      phase_ends_at = now() + make_interval(secs => ${SECONDS_PER_ROUND[mode] + 1}),
      version = version + 1, updated_at = now()
    where code = ${code}`;
}

async function scoreCurrentRound(tx: Tx, room: LockedRoom) {
  const engine = engineFor(room.mode)!;
  const itemId = room.plan![room.current_round - 1];
  const rows = await tx<{ player_id: string; raw: string | null }[]>`
    select p.id as player_id, a.raw from players p
    left join answers a on a.player_id = p.id and a.room_code = p.room_code and a.round = ${room.current_round}
    where p.room_code = ${room.code}`;
  const scored = await engine.score(itemId, rows.map((r) => ({ playerId: r.player_id, raw: r.raw })));
  for (const s of scored) {
    await tx`
      insert into answers (room_code, round, player_id, raw, points, detail)
      values (${room.code}, ${room.current_round}, ${s.playerId}, null, ${s.points}, ${tx.json(s.detail as postgres.JSONValue)})
      on conflict (room_code, round, player_id) do update set points = excluded.points, detail = excluded.detail`;
    if (s.points) await tx`update players set score = score + ${s.points} where id = ${s.playerId}`;
  }
}

/**
 * Moves the game along when a deadline has passed or everyone has answered. Called on every read and write,
 * so the game needs no background worker. The row lock makes sure a round is only scored once.
 */
export async function advance(code: string, sql: postgres.Sql = db()) {
  for (let step = 0; step < 3; step++) {
    const moved = await sql.begin(async (tx) => {
      const [room] = await tx<LockedRoom[]>`
        select r.code, r.mode, r.total_rounds, r.phase, r.current_round, r.phase_ends_at, r.plan,
          (r.phase_ends_at is not null and now() >= r.phase_ends_at) as due,
          (select count(*) from answers a where a.room_code = r.code and a.round = r.current_round)
            >= (select count(*) from players p where p.room_code = r.code) as all_in
        from rooms r where r.code = ${code} for update`;
      if (!room) return false;
      if (room.phase === "playing" && (room.due || room.all_in)) {
        await scoreCurrentRound(tx, room);
        await tx`
          update rooms set phase = 'reveal', phase_ends_at = now() + make_interval(secs => ${REVEAL_SECONDS}),
            version = version + 1, updated_at = now()
          where code = ${code}`;
        return true;
      }
      if (room.phase === "reveal" && room.due) {
        if (room.current_round >= room.total_rounds) {
          await tx`update rooms set phase = 'finished', phase_ends_at = null, version = version + 1, updated_at = now() where code = ${code}`;
        } else {
          await tx`
            update rooms set phase = 'playing', current_round = current_round + 1,
              phase_ends_at = now() + make_interval(secs => ${SECONDS_PER_ROUND[room.mode] + 1}),
              version = version + 1, updated_at = now()
            where code = ${code}`;
        }
        return true;
      }
      return false;
    });
    if (!moved) return;
  }
}

/** Cheap check so most polls skip the lock entirely. */
export async function advanceIfDue(code: string) {
  const sql = db();
  const [r] = await sql<{ due: boolean }[]>`
    select (phase in ('playing', 'reveal') and phase_ends_at is not null and now() >= phase_ends_at) as due
    from rooms where code = ${code}`;
  if (r?.due) await advance(code, sql);
}

export async function submitAnswer(code: string, playerId: string, round: unknown, raw: unknown) {
  const text = typeof raw === "string" ? raw.trim().slice(0, MAX_ANSWER_LENGTH) : "";
  if (!text) throw new AppError(400, "Type an answer first.");
  const sql = db();
  const inserted = await sql`
    insert into answers (room_code, round, player_id, raw)
    select r.code, r.current_round, ${playerId}, ${text} from rooms r
    where r.code = ${code} and r.phase = 'playing' and r.current_round = ${Number(round)}
      and now() <= r.phase_ends_at + make_interval(secs => ${GRACE_SECONDS})
    on conflict (room_code, round, player_id) do nothing
    returning round`;
  if (inserted.length === 0) {
    const [existing] = await sql`select 1 from answers where room_code = ${code} and round = ${Number(round)} and player_id = ${playerId} and raw is not null`;
    throw new AppError(409, existing ? "You've already answered this round." : "Time's up for this round.");
  }
  await advance(code, sql);
}

/** Host skips the rest of the reveal and starts the next round now. */
export async function skipReveal(code: string) {
  const sql = db();
  await sql`update rooms set phase_ends_at = now() where code = ${code} and phase = 'reveal'`;
  await advance(code, sql);
}

/** Host sends everyone back to the lobby with scores cleared, keeping the room and its players. */
export async function backToLobby(code: string) {
  const sql = db();
  await sql.begin(async (tx) => {
    await tx`delete from answers where room_code = ${code}`;
    await tx`update players set score = 0 where room_code = ${code}`;
    await tx`
      update rooms set phase = 'lobby', current_round = 0, plan = null, phase_ends_at = null,
        version = version + 1, updated_at = now()
      where code = ${code}`;
  });
}

export interface RoundView {
  number: number;
  prompt: Record<string, unknown>;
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

export async function roundViews(code: string, mode: Mode, phase: Phase, round: number, plan: string[] | null, playerId: string) {
  const engine = engineFor(mode);
  if (!engine || !plan || round < 1) return { round: null, reveal: null };
  const itemId = plan[round - 1];
  const sql = db();
  const rows = await sql<{ player_id: string; raw: string | null; points: number | null; detail: Record<string, unknown> | null }[]>`
    select player_id, raw, points, detail from answers where room_code = ${code} and round = ${round}`;
  if (phase === "playing") {
    const mine = rows.find((r) => r.player_id === playerId);
    const round_: RoundView = {
      number: round,
      prompt: await engine.prompt(itemId),
      answeredCount: rows.length,
      answeredIds: rows.map((r) => r.player_id),
      yourAnswer: mine?.raw ?? null,
    };
    return { round: round_, reveal: null };
  }
  if (phase === "reveal" || phase === "finished") {
    const results = rows.map((r) => ({ playerId: r.player_id, raw: r.raw, points: r.points ?? 0, detail: r.detail ?? {} }));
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
