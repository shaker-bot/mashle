"use client";

import { api } from "@/lib/client";
import type { RoomState } from "@/lib/rooms";

/** Locks in the player's answer for this round (stage 0). */
export function sendAnswer(state: RoomState, token: string, answer: string) {
  return api(`/api/rooms/${state.code}/answer`, { body: { round: state.round!.number, answer }, token });
}

/** Sends a move (a guess, a check, a vote) and returns the engine's result for this player. */
export async function sendMove<T = Record<string, unknown>>(state: RoomState, token: string, input: string): Promise<T> {
  const r = await api<{ result: T }>(`/api/rooms/${state.code}/move`, {
    body: { round: state.round!.number, stage: state.round!.stage, input },
    token,
  });
  return r.result;
}
