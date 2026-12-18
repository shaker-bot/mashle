export type Mode = "krillion" | "chainle";
export type Phase = "lobby" | "playing" | "reveal" | "finished";

export const MODES: Mode[] = ["krillion", "chainle"];
export const MIN_ROUNDS = 6;
export const MAX_ROUNDS = 10;
export const DEFAULT_ROUNDS = 6;
export const MAX_PLAYERS = 10;

export const SECONDS_PER_ROUND: Record<Mode, number> = { krillion: 45, chainle: 60 };

export const MODE_NAMES: Record<Mode, string> = { krillion: "Krillion", chainle: "Chainle" };

export const MODE_TAGLINES: Record<Mode, string> = {
  krillion: "Name something that fits the clue. The rarer your answer, the more it's worth.",
  chainle: "Find the one word that links the clues. The closer the link, the higher the score.",
};

export interface RuleSection {
  heading: string;
  points: string[];
}

export const RULES: Record<Mode, RuleSection[]> = {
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
