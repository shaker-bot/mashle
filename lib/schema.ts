// The app's tables. After changing one, run `npm run db:generate` to write the migration that changes the database to match.
import { sql } from "drizzle-orm";
import { type AnyPgColumn, bigserial, boolean, check, foreignKey, index, integer, jsonb, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { Mode, Phase } from "./game";
import type { Settings } from "./ydrapoej/rooms";
import type { GameState } from "./ydrapoej/game";

/** Every mode a room can be in. Ydrapoej has its own rules, so it isn't one of the word games' modes. */
export type AnyMode = Mode | "ydrapoej";

const at = (name: string) => timestamp(name, { withTimezone: true });

export const rooms = pgTable("rooms", {
  code: text().primaryKey(),
  passwordHash: text("password_hash").notNull(),
  mode: text().$type<AnyMode>().notNull(),
  totalRounds: integer("total_rounds").notNull(),
  phase: text().$type<Phase>().notNull().default("lobby"),
  currentRound: integer("current_round").notNull().default(0),
  phaseEndsAt: at("phase_ends_at"),
  hostId: uuid("host_id"),
  version: integer().notNull().default(0),
  createdAt: at("created_at").notNull().defaultNow(),
  updatedAt: at("updated_at").notNull().defaultNow(),
  plan: jsonb().$type<string[]>(),
  stage: integer().notNull().default(0),
  roundStartedAt: at("round_started_at"),
}, () => [
  check("rooms_mode_check", sql`mode in ('krillion', 'chainle', 'hotcold', 'herd', 'ladder', 'fakedef', 'ydrapoej')`),
  check("rooms_phase_check", sql`phase in ('lobby', 'playing', 'reveal', 'finished')`),
  check("rooms_total_rounds_check", sql`total_rounds between 6 and 10`),
]).enableRLS();

const roomCode = () => text("room_code").notNull();
const playerId = () => uuid("player_id").notNull();
// Named to match the constraints already in the live database.
const roomFk = (table: string, column: AnyPgColumn) =>
  foreignKey({ name: `${table}_room_code_fkey`, columns: [column], foreignColumns: [rooms.code] }).onDelete("cascade");
const playerFk = (table: string, column: AnyPgColumn) =>
  foreignKey({ name: `${table}_player_id_fkey`, columns: [column], foreignColumns: [players.id] }).onDelete("cascade");

export const players = pgTable("players", {
  id: uuid().primaryKey(),
  roomCode: roomCode(),
  name: text().notNull(),
  score: integer().notNull().default(0),
  joinedAt: at("joined_at").notNull().defaultNow(),
  lastSeen: at("last_seen").notNull().defaultNow(),
}, (t) => [roomFk("players", t.roomCode), uniqueIndex("players_room_name").on(t.roomCode, sql`lower(${t.name})`)]).enableRLS();

export const joinAttempts = pgTable("join_attempts", {
  id: bigserial({ mode: "number" }).primaryKey(),
  roomCode: text("room_code").notNull(),
  ok: boolean().notNull(),
  at: at("at").notNull().defaultNow(),
}, (t) => [index("join_attempts_room_at").on(t.roomCode, t.at)]).enableRLS();

export const answers = pgTable("answers", {
  roomCode: roomCode(),
  round: integer().notNull(),
  playerId: playerId(),
  raw: text(),
  points: integer(),
  detail: jsonb().$type<Record<string, unknown>>(),
  submittedAt: at("submitted_at").notNull().defaultNow(),
}, (t) => [roomFk("answers", t.roomCode), playerFk("answers", t.playerId), primaryKey({ name: "answers_pkey", columns: [t.roomCode, t.round, t.playerId] })]).enableRLS();

export const moves = pgTable("moves", {
  roomCode: roomCode(),
  round: integer().notNull(),
  playerId: playerId(),
  stage: integer().notNull(),
  seq: integer().notNull(),
  raw: text().notNull(),
  result: jsonb().$type<Record<string, unknown>>().notNull().default({}),
  final: boolean().notNull().default(false),
  at: at("at").notNull().defaultNow(),
}, (t) => [roomFk("moves", t.roomCode), playerFk("moves", t.playerId), primaryKey({ name: "moves_pkey", columns: [t.roomCode, t.round, t.playerId, t.stage, t.seq] })]).enableRLS();

export const packItems = pgTable("pack_items", {
  mode: text().$type<AnyMode>().notNull(),
  id: text().notNull(),
  data: jsonb().$type<Record<string, unknown>>().notNull(),
  active: boolean().notNull().default(true),
  updatedAt: at("updated_at").notNull().defaultNow(),
}, (t) => [primaryKey({ name: "pack_items_pkey", columns: [t.mode, t.id] })]).enableRLS();

export const usedItems = pgTable("used_items", {
  mode: text().$type<AnyMode>().notNull(),
  id: text().notNull(),
  usedAt: at("used_at").notNull().defaultNow(),
}, (t) => [primaryKey({ name: "used_items_pkey", columns: [t.mode, t.id] })]).enableRLS();

export const ydrapoejGames = pgTable("ydrapoej_games", {
  roomCode: roomCode().primaryKey(),
  settings: jsonb().$type<Settings>().notNull(),
  state: jsonb().$type<GameState>(),
}, (t) => [roomFk("ydrapoej_games", t.roomCode)]).enableRLS();

/** Cached live-judge verdicts, keyed by clue and the normalized Krillion answer. */
export const krillionJudgeCache = pgTable("krillion_judge_cache", {
  clueId: text("clue_id").notNull(),
  answerKey: text("answer_key").notNull(),
  fits: boolean().notNull(),
  canonical: text().notNull(),
  tier: integer().notNull(),
  points: integer().notNull(),
  raw: text().notNull(),
  createdAt: at("created_at").notNull().defaultNow(),
}, (t) => [primaryKey({ name: "krillion_judge_cache_pkey", columns: [t.clueId, t.answerKey] })]).enableRLS();

/** Unmatched guesses and live verdicts, including pack-only fallbacks, for later review. */
export const krillionJudgeLog = pgTable("krillion_judge_log", {
  id: bigserial({ mode: "number" }).primaryKey(),
  clueId: text("clue_id").notNull(),
  raw: text().notNull(),
  answerKey: text("answer_key").notNull(),
  fits: boolean(),
  canonical: text(),
  tier: integer(),
  fallback: boolean().notNull().default(false),
  at: at("at").notNull().defaultNow(),
}, (t) => [index("krillion_judge_log_clue_at").on(t.clueId, t.at)]).enableRLS();
