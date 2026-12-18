import type { ReactNode } from "react";
import type { RoomState } from "@/lib/rooms";
import type { RevealView } from "@/lib/play";

export interface ModeProps {
  state: RoomState;
  token: string;
  refresh: () => Promise<void>;
}

export type RevealResult = RevealView["results"][number];

/**
 * How a mode looks in the browser. Game.tsx draws the round bar, timer, "who's in" list, standings and
 * buttons; a mode fills in the parts below. Anything left out uses the default (a one-answer form, and
 * the raw answer in each reveal row), which is what Krillion and Chainle use.
 */
export interface ModeUI {
  /** The prompt, big while playing and small (small = true) on the reveal. */
  Prompt?: (p: { prompt: Record<string, unknown>; small?: boolean; state: RoomState }) => ReactNode;
  /** Replaces the answer form under the prompt while playing. state.round.stage and state.round.mine are yours. */
  Play?: (p: ModeProps) => ReactNode;
  /** Heading over the "who's done" list, e.g. "Votes in" for a voting stage. Default "Answers in". */
  doneLabel?: (stage: number) => string;
  /** The middle cell of a reveal row: what this player did. Default shows the raw answer. */
  ResultWhat?: (p: { result: RevealResult; state: RoomState }) => ReactNode;
  /** Replaces the whole list of reveal rows. */
  RevealBody?: (p: { reveal: RevealView; state: RoomState }) => ReactNode;
  /** Shown under the reveal rows (the answer, the best path, ...). */
  RevealExtra?: (p: { reveal: RevealView; state: RoomState }) => ReactNode;
}
