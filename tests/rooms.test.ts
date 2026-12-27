import { sql } from "drizzle-orm";
import { beforeAll, afterAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

process.env.DATABASE_URL ??= "postgres://mashle:mashle@localhost:5432/mashle";
process.env.SESSION_SECRET ??= "test-secret-test-secret-test-secret";

const { db } = await import("@/lib/db");
const { runMigrations } = await import("@/lib/migrate");
const rooms = await import("@/lib/rooms");
const { readToken } = await import("@/lib/auth");

const create = (over: Record<string, unknown> = {}) =>
  rooms.createRoom({ name: "Host", password: "hunter22", mode: "krillion", rounds: 6, ...over });

beforeAll(async () => {
  await runMigrations(db());
  await db().execute(sql`truncate rooms, players, join_attempts, answers cascade`);
  const { syncModePack } = await import("@/lib/packs");
  const { parseKrillionPack } = await import("@/lib/modes/krillion-pack");
  await syncModePack(db(), "krillion", parseKrillionPack(readFileSync("data/krillion.txt", "utf8")).map((c) => ({ ...c })));
  await syncModePack(db(), "chainle", JSON.parse(readFileSync("data/chainle.json", "utf8")));
});
afterAll(async () => {
  await db().$client.end();
});

describe("rooms", () => {
  it("creates a room and lets the host read it", async () => {
    const r = await create();
    expect(r.code).toMatch(/^[A-Z2-9]{5}$/);
    const s = await rooms.getRoomState(readToken(r.token), r.code);
    expect(s.phase).toBe("lobby");
    expect(s.you.isHost).toBe(true);
    expect(s.players.map((p) => p.name)).toEqual(["Host"]);
  });

  it("validates settings", async () => {
    await expect(create({ rounds: 5 })).rejects.toThrow(/between 6 and 10/);
    await expect(create({ rounds: 11 })).rejects.toThrow(/between 6 and 10/);
    await expect(create({ mode: "chess" })).rejects.toThrow(/game mode/);
    await expect(create({ password: "abc" })).rejects.toThrow(/4 to 64/);
  });

  it("requires the right password to join, and hides whether the room exists", async () => {
    const r = await create();
    await expect(rooms.joinRoom(r.code, { name: "Ana", password: "wrong" })).rejects.toThrow(/don't match/);
    await expect(rooms.joinRoom("ZZZZZ", { name: "Ana", password: "hunter22" })).rejects.toThrow(/don't match/);
    const j = await rooms.joinRoom(r.code.toLowerCase(), { name: "Ana", password: "hunter22" });
    const s = await rooms.getRoomState(readToken(j.token), r.code);
    expect(s.players).toHaveLength(2);
    expect(s.you.isHost).toBe(false);
  });

  it("gives a returning name the same seat", async () => {
    const r = await create();
    const a = await rooms.joinRoom(r.code, { name: "Ana", password: "hunter22" });
    const b = await rooms.joinRoom(r.code, { name: "ana", password: "hunter22" });
    expect(b.playerId).toBe(a.playerId);
  });

  it("locks a room after repeated wrong passwords", async () => {
    const r = await create();
    for (let i = 0; i < 8; i++) await rooms.joinRoom(r.code, { name: "X", password: "nope" }).catch(() => {});
    await expect(rooms.joinRoom(r.code, { name: "X", password: "hunter22" })).rejects.toThrow(/Too many/);
  });

  it("caps rooms at 10 players", async () => {
    const r = await create();
    for (let i = 1; i < 10; i++) await rooms.joinRoom(r.code, { name: `P${i}`, password: "hunter22" });
    await expect(rooms.joinRoom(r.code, { name: "P10", password: "hunter22" })).rejects.toThrow(/full/);
  });

  it("only lets the host change settings and start, and locks joining after start", async () => {
    const r = await create();
    const host = readToken(r.token);
    const j = await rooms.joinRoom(r.code, { name: "Ana", password: "hunter22" });
    const guest = readToken(j.token);
    await expect(rooms.updateSettings(guest, r.code, { rounds: 8 })).rejects.toThrow(/Only the host/);
    await rooms.updateSettings(host, r.code, { mode: "chainle", rounds: 10 });
    let s = await rooms.getRoomState(host, r.code);
    expect([s.mode, s.totalRounds]).toEqual(["chainle", 10]);
    await expect(rooms.startGame(guest, r.code)).rejects.toThrow(/Only the host/);
    await rooms.startGame(host, r.code);
    s = await rooms.getRoomState(host, r.code);
    expect([s.phase, s.currentRound]).toEqual(["playing", 1]);
    expect(Array.isArray(s.round?.prompt.clues)).toBe(true);
    await expect(rooms.joinRoom(r.code, { name: "Late", password: "hunter22" })).rejects.toThrow(/already started/);
    // A player who was already in can still get back in.
    await expect(rooms.joinRoom(r.code, { name: "Ana", password: "hunter22" })).resolves.toBeTruthy();
  });

  it("hands the room to the next player when the host leaves", async () => {
    const r = await create();
    const j = await rooms.joinRoom(r.code, { name: "Ana", password: "hunter22" });
    await rooms.leaveRoom(readToken(r.token), r.code);
    const s = await rooms.getRoomState(readToken(j.token), r.code);
    expect(s.you.isHost).toBe(true);
    await rooms.leaveRoom(readToken(j.token), r.code);
    const [{ n }] = await db().execute(sql`select count(*)::int as n from rooms where code = ${r.code}`);
    expect(n).toBe(0);
  });

  it("rejects forged and cross-room tokens", async () => {
    const a = await create();
    const b = await create();
    expect(readToken(a.token + "x")).toBeNull();
    await expect(rooms.getRoomState(readToken(a.token), b.code)).rejects.toThrow(/Join this room/);
  });
});

describe("krillion game flow", () => {
  it("plays rounds, scores them once, reveals, and finishes", async () => {
    const { advance } = await import("@/lib/play");
    const r = await create({ rounds: 6 });
    const host = readToken(r.token);
    const j = await rooms.joinRoom(r.code, { name: "Ana", password: "hunter22" });
    const guest = readToken(j.token);
    await rooms.startGame(host, r.code);

    let s = await rooms.getRoomState(guest, r.code);
    expect(s.phase).toBe("playing");
    expect(typeof s.round?.prompt.clue).toBe("string");
    const [{ plan }] = await db().execute<{ plan: string[] }>(sql`select plan from rooms where code = ${r.code}`);
    expect(plan).toHaveLength(6);

    await rooms.answer(host, r.code, { round: 1, answer: "zzzz not an answer" });
    await expect(rooms.answer(host, r.code, { round: 1, answer: "again" })).rejects.toThrow(/already answered/);
    s = await rooms.getRoomState(guest, r.code);
    expect(s.round?.answeredCount).toBe(1);
    expect(s.reveal).toBeNull();

    // Last answer in ends the round right away.
    await rooms.answer(guest, r.code, { round: 1, answer: "also wrong" });
    s = await rooms.getRoomState(guest, r.code);
    expect(s.phase).toBe("reveal");
    expect(s.reveal?.results).toHaveLength(2);
    expect(s.reveal?.results.every((x) => x.points === 0)).toBe(true);

    // Extra advance calls must not score twice or skip rounds.
    await advance(r.code);
    await advance(r.code);
    s = await rooms.getRoomState(guest, r.code);
    expect([s.phase, s.currentRound]).toEqual(["reveal", 1]);

    await expect(rooms.nextRound(guest, r.code)).rejects.toThrow(/Only the host/);
    await rooms.nextRound(host, r.code);
    s = await rooms.getRoomState(guest, r.code);
    expect([s.phase, s.currentRound]).toEqual(["playing", 2]);

    // A deadline passing with nobody answering still ends the round.
    for (let round = 2; round <= 6; round++) {
      await db().execute(sql`update rooms set phase_ends_at = now() - interval '1 second' where code = ${r.code}`);
      s = await rooms.getRoomState(guest, r.code);
      expect([s.phase, s.currentRound]).toEqual(["reveal", round]);
      await rooms.nextRound(host, r.code);
    }
    s = await rooms.getRoomState(guest, r.code);
    expect(s.phase).toBe("finished");
    await expect(rooms.answer(guest, r.code, { round: 6, answer: "late" })).rejects.toThrow(/Time's up/);

    await rooms.returnToLobby(host, r.code);
    s = await rooms.getRoomState(guest, r.code);
    expect([s.phase, s.currentRound, s.players.every((p) => p.score === 0)]).toEqual(["lobby", 0, true]);
  });

  it("adds points to player totals", async () => {
    const r = await create();
    const host = readToken(r.token);
    await rooms.startGame(host, r.code);
    const [{ plan }] = await db().execute<{ plan: string[] }>(sql`select plan from rooms where code = ${r.code}`);
    const { parseKrillionPack } = await import("@/lib/modes/krillion-pack");
    const pack = parseKrillionPack(readFileSync("data/krillion.txt", "utf8"));
    const clue = pack.find((c) => c.id === plan[0])!;
    const first = clue.answers["1"]![0];
    const spelling = typeof first === "string" ? first.split("|")[0] : first.spelling;
    await rooms.answer(host, r.code, { round: 1, answer: spelling });
    const s = await rooms.getRoomState(host, r.code);
    expect(s.players[0].score).toBe(10);
    expect(s.reveal?.results[0].detail.tierName).toBe("Plankton");
  });
});
