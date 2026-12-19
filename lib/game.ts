import { meta as fakedef } from "./modes/fakedef.meta";
import { meta as herd } from "./modes/herd.meta";
import { meta as hotcold } from "./modes/hotcold.meta";
import { meta as ladder } from "./modes/ladder.meta";

export type Mode = "krillion" | "chainle" | "hotcold" | "herd" | "ladder" | "fakedef";
export type Phase = "lobby" | "playing" | "reveal" | "finished";

export const MODES: Mode[] = ["krillion", "chainle", "hotcold", "herd", "ladder", "fakedef"];

/**
 * Everything about a mode that the browser needs too. Newer modes keep theirs in lib/modes/<mode>.meta.ts
 * (which may only import types, since this file is shipped to the browser).
 */
export interface ModeMeta {
  name: string;
  tagline: string;
  /**
   * Seconds for each stage of a round. Most modes have one stage. A mode with a second stage (such as a vote)
   * lists it here; the round moves on when everyone is done with a stage or its time runs out.
   */
  stages: number[];
  /** Seconds the reveal stays up before the next round (default 15). */
  revealSeconds?: number;
  /** Longest text accepted for an answer or a move. */
  maxAnswerLength: number;
  placeholder: string;
  rules: RuleSection[];
}

const NEW_MODES = { hotcold, herd, ladder, fakedef } satisfies Record<string, ModeMeta>;
export const MIN_ROUNDS = 6;
export const MAX_ROUNDS = 10;
export const DEFAULT_ROUNDS = 6;
export const MAX_PLAYERS = 10;

const OLD_SECONDS = { krillion: 45, chainle: 60 };

const OLD_NAMES = { krillion: "Krillion", chainle: "Chainle" };

const OLD_TAGLINES = {
  krillion: "Name something that fits the clue. The rarer your answer, the more it's worth.",
  chainle: "Find the one word that links the clues. The closer the link, the higher the score.",
};

export interface RuleSection {
  heading: string;
  points: string[];
}

const OLD_RULES: Record<"krillion" | "chainle", RuleSection[]> = {
  krillion: [
    {
      heading: "Each round",
      points: [
        "Everyone sees the same clue, such as \u201cA fruit that's red\u201d.",
        "You have 45 seconds to type one answer. You can't change it after you submit.",
      ],
    },
    {
      heading: "Scoring",
      points: [
        "Any correct answer scores. Rarer answers score more: Common 10, Familiar 30, Rare 60, Deep cut 85, One in a krillion 100.",
        "Wrong, misspelled beyond recognition, or blank answers score 0.",
        "Room bonus: 15 extra points if your correct answer is one nobody else in the room gave. It applies when at least two players answered correctly.",
      ],
    },
    {
      heading: "Winning",
      points: ["After each round you'll see everyone's answers. Highest total after the last round wins."],
    },
  ],
  chainle: [
    {
      heading: "Each round",
      points: [
        "You'll see two or three clue words (or sometimes just one).",
        "Type a single word that connects to all of them. Example: for \u201cpizza\u201d and \u201cpasta\u201d, try \u201csauce\u201d.",
        "You get one guess and 60 seconds. You can't change it after you submit.",
      ],
    },
    {
      heading: "Scoring",
      points: [
        "Each guess scores 0 to 1,000 based on how closely it connects to the clues.",
        "With two clues, a word that only fits one of them scores 0.",
        "With three clues, fitting two of them still earns partial points.",
        "The clue words themselves (and forms of them, like \u201cpizzas\u201d) score 0. Plurals and small typos are fine.",
      ],
    },
    {
      heading: "Winning",
      points: ["After each round you'll see everyone's guesses and the best link. Highest total wins."],
    },
  ],
};

export const MODE_META: Record<Mode, ModeMeta> = {
  krillion: { name: OLD_NAMES.krillion, tagline: OLD_TAGLINES.krillion, stages: [OLD_SECONDS.krillion], maxAnswerLength: 60, placeholder: "Your answer", rules: OLD_RULES.krillion },
  chainle: { name: OLD_NAMES.chainle, tagline: OLD_TAGLINES.chainle, stages: [OLD_SECONDS.chainle], maxAnswerLength: 60, placeholder: "One word", rules: OLD_RULES.chainle },
  ...NEW_MODES,
};

const each = <T>(f: (m: ModeMeta) => T) => Object.fromEntries(MODES.map((m) => [m, f(MODE_META[m])])) as Record<Mode, T>;

/** Seconds in the first (answering) stage of a round. */
export const SECONDS_PER_ROUND = each((m) => m.stages[0]);
export const MODE_NAMES = each((m) => m.name);
export const MODE_TAGLINES = each((m) => m.tagline);
export const RULES = each((m) => m.rules);
