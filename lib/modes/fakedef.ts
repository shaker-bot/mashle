import { AppError } from "../errors";
import type { ModeEngine } from "./shared";

// Placeholder until this mode is built.
export const engine: ModeEngine = {
  pick: async () => {
    throw new AppError(409, "This mode isn't playable yet.");
  },
  prompt: async () => ({}),
  score: async (_id, subs) => subs.map((s) => ({ playerId: s.playerId, points: 0, detail: {} })),
  revealExtra: async () => ({}),
};
