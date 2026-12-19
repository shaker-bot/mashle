import type postgres from "postgres";
import { db } from "./db";
import { AppError } from "./errors";
import { MODE_META, type Mode, type Phase } from "./game";
import { engineFor, type Move, type Submission } from "./modes";

/** Seconds the answers stay on screen before the next round starts on its own, unless the mode sets its own. */
export const REVEAL_SECONDS = 15;
/** Extra seconds after the visible deadline for a late network request to still count. */
const GRACE_SECONDS = 2;

interface LockedRoom {
  code: string;
  mode: Mode;
  total_rounds: number;
  phase: Phase;
  current_round: number;
  phase_ends_at: Date | null;
  plan: string[] | null;
  stage: number;
  due: boolean;
  all_in: boolean;
}

type Tx = postgres.TransactionSql;

export async function beginGame(tx: Tx, code: string, mode: Mode, totalRounds: number) {
  const engine = engineFor(mode);
  if (!engine) throw new AppError(409, "This mode isn't playable yet.");
  const plan = await engine.pick(totalRounds);
  await tx`delete from answers where room_code = ${code}`;
  await tx`delete from moves where room_code = ${code}`;
  await tx`update players set score = 0 where room_code = ${code}`;
  await tx`
    update rooms set phase = 'playing', current_round = 1, plan = ${tx.json(plan)},
      stage = 0, round_started_at = now(), phase_ends_at = now() + make_interval(secs => ${stageSeconds(mode, 0) + 1}),
      version = version + 1, updated_at = now()
    where code = ${code}`;
}

export function stageSeconds(mode: Mode, stage: number): number {
  return MODE_META[mode].stages[stage] ?? MODE_META[mode].stages[0];
}

interface SubRow {
  player_id: string;
  raw: string | null;
  ms: number | null;
}

interface MoveRow {
  player_id: string;
  stage: number;
  seq: number;
  raw: string;
  result: Record<string, unknown>;
  final: boolean;
  ms: number;
}

/** Every player's answer and moves for a round, including players who haven't answered. */
async function submissions(sql: postgres.Sql | Tx, code: string, round: number): Promise<Submission[]> {
  const rows = await sql<SubRow[]>`
    select p.id as player_id, a.raw,
      case when a.raw is null then null
        else (extract(epoch from (a.submitted_at - r.round_started_at)) * 1000)::int end as ms
    from players p
    join rooms r on r.code = p.room_code
    left join answers a on a.player_id = p.id and a.room_code = p.room_code and a.round = ${round}
    where p.room_code = ${code}
    order by p.joined_at`;
  const moves = await sql<MoveRow[]>`
    select m.player_id, m.stage, m.seq, m.raw, m.result, m.final,
      (extract(epoch from (m.at - r.round_started_at)) * 1000)::int as ms
    from moves m join rooms r on r.code = m.room_code
    where m.room_code = ${code} and m.round = ${round}
    order by m.at, m.seq`;
  const byPlayer = new Map<string, Move[]>();
  for (const m of moves) {
    const list = byPlayer.get(m.player_id) ?? [];
    list.push({ stage: m.stage, seq: m.seq, raw: m.raw, result: m.result, final: m.final, ms: m.ms });
    byPlayer.set(m.player_id, list);
  }
  return rows.map((r) => ({ playerId: r.player_id, raw: r.raw, ms: r.ms, moves: byPlayer.get(r.player_id) ?? [] }));
}

async function scoreCurrentRound(tx: Tx, room: LockedRoom) {
  const engine = engineFor(room.mode)!;
  const itemId = room.plan![room.current_round - 1];
  const scored = await engine.score(itemId, await submissions(tx, room.code, room.current_round));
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
        select r.code, r.mode, r.total_rounds, r.phase, r.current_round, r.phase_ends_at, r.plan, r.stage,
          (r.phase_ends_at is not null and now() >= r.phase_ends_at) as due,
          (case when r.stage = 0
             then (select count(*) from answers a where a.room_code = r.code and a.round = r.current_round)
             else (select count(distinct m.player_id) from moves m
                   where m.room_code = r.code and m.round = r.current_round and m.stage = r.stage and m.final) end)
            >= (select count(*) from players p where p.room_code = r.code) as all_in
        from rooms r where r.code = ${code} for update`;
      if (!room) return false;
      if (room.phase === "playing" && (room.due || room.all_in) && room.stage + 1 < MODE_META[room.mode].stages.length) {
        await tx`
          update rooms set stage = stage + 1,
            phase_ends_at = now() + make_interval(secs => ${stageSeconds(room.mode, room.stage + 1) + 1}),
            version = version + 1, updated_at = now()
          where code = ${code}`;
        return true;
      }
      if (room.phase === "playing" && (room.due || room.all_in)) {
        await scoreCurrentRound(tx, room);
        await tx`
          update rooms set phase = 'reveal', phase_ends_at = now() + make_interval(secs => ${MODE_META[room.mode].revealSeconds ?? REVEAL_SECONDS}),
            version = version + 1, updated_at = now()
          where code = ${code}`;
        return true;
      }
      if (room.phase === "reveal" && room.due) {
        if (room.current_round >= room.total_rounds) {
          await tx`update rooms set phase = 'finished', phase_ends_at = null, version = version + 1, updated_at = now() where code = ${code}`;
        } else {
          await tx`
            update rooms set phase = 'playing', current_round = current_round + 1, stage = 0, round_started_at = now(),
              phase_ends_at = now() + make_interval(secs => ${stageSeconds(room.mode, 0) + 1}),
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

function cleanText(mode: Mode, raw: unknown): string {
  const text = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ").slice(0, MODE_META[mode].maxAnswerLength) : "";
  if (!text) throw new AppError(400, "Type an answer first.");
  return text;
}

export async function submitAnswer(code: string, mode: Mode, playerId: string, round: unknown, raw: unknown) {
  const text = cleanText(mode, raw);
  const sql = db();
  const inserted = await sql`
    insert into answers (room_code, round, player_id, raw)
    select r.code, r.current_round, ${playerId}, ${text} from rooms r
    where r.code = ${code} and r.phase = 'playing' and r.current_round = ${Number(round)} and r.stage = 0
      and now() <= r.phase_ends_at + make_interval(secs => ${GRACE_SECONDS})
    on conflict (room_code, round, player_id) do nothing
    returning round`;
  if (inserted.length === 0) {
    const [existing] = await sql`select 1 from answers where room_code = ${code} and round = ${Number(round)} and player_id = ${playerId} and raw is not null`;
    throw new AppError(409, existing ? "You've already answered this round." : "Time's up for this round.");
  }
  await advance(code, sql);
}

/**
 * A guess, check or vote during a round, for modes with ModeEngine.move. Returns the engine's result for the
 * player straight away. Moves from one player are handled one at a time, so the engine sees an up-to-date history.
 */
export async function makeMove(code: string, mode: Mode, playerId: string, round: unknown, stage: unknown, raw: unknown) {
  const engine = engineFor(mode);
  if (!engine?.move) throw new AppError(400, "This mode doesn't take moves.");
  const text = cleanText(mode, raw);
  const sql = db();
  const outcome = await sql.begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext(${code + ":" + playerId}))`;
    const [room] = await tx<{ plan: string[]; current_round: number; stage: number; open: boolean }[]>`
      select plan, current_round, stage,
        (phase = 'playing' and now() <= phase_ends_at + make_interval(secs => ${GRACE_SECONDS})) as open
      from rooms where code = ${code}`;
    if (!room?.open || room.current_round !== Number(round)) throw new AppError(409, "Time's up for this round.");
    if (room.stage !== Number(stage ?? 0)) throw new AppError(409, "This part of the round is over.");
    const everyone = await submissions(tx, code, room.current_round);
    const me = everyone.find((s) => s.playerId === playerId);
    if (!me) throw new AppError(401, "You're no longer in this room. Join again.");
    const mine = (me.moves ?? []).filter((m) => m.stage === room.stage);
    if (room.stage === 0 && me.raw !== null) throw new AppError(409, "You've already locked in this round.");
    if (room.stage > 0 && mine.some((m) => m.final)) throw new AppError(409, "You're already done with this part.");
    const out = await engine.move!(room.plan[room.current_round - 1], { stage: room.stage, playerId, raw: text, mine, everyone });
    if (out.store !== false) {
      await tx`
        insert into moves (room_code, round, player_id, stage, seq, raw, result, final)
        values (${code}, ${room.current_round}, ${playerId}, ${room.stage}, ${mine.length}, ${text},
          ${tx.json(out.result as postgres.JSONValue)}, ${room.stage > 0 && !!out.done})`;
    }
    if (room.stage === 0 && out.lockIn !== undefined) {
      await tx`
        insert into answers (room_code, round, player_id, raw)
        values (${code}, ${room.current_round}, ${playerId}, ${out.lockIn.slice(0, MODE_META[mode].maxAnswerLength) || "-"})
        on conflict (room_code, round, player_id) do nothing`;
    }
    return out;
  });
  if ((outcome.lockIn !== undefined && Number(stage ?? 0) === 0) || outcome.done) await advance(code, sql);
  return outcome.result;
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
    await tx`delete from moves where room_code = ${code}`;
    await tx`update players set score = 0 where room_code = ${code}`;
    await tx`
      update rooms set phase = 'lobby', current_round = 0, stage = 0, plan = null, phase_ends_at = null,
        version = version + 1, updated_at = now()
      where code = ${code}`;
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
  const sql = db();
  const rows = await sql<{ player_id: string; raw: string | null; points: number | null; detail: Record<string, unknown> | null }[]>`
    select player_id, raw, points, detail from answers where room_code = ${code} and round = ${round}`;
  if (phase === "playing") {
    const mine = rows.find((r) => r.player_id === playerId);
    let answeredIds = rows.map((r) => r.player_id);
    let view: Record<string, unknown> = {};
    if (stage > 0 || engine.view) {
      const everyone = await submissions(sql, code, round);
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
