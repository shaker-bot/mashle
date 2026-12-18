import type { ModeMeta } from "../game";

// Shipped to the browser: import types only.
export const meta: ModeMeta = {
  name: "Ladder Race",
  tagline: "Get from one word to another, changing one letter at a time.",
  stages: [90],
  maxAnswerLength: 200,
  placeholder: "Next word",
  rules: [
    {
      heading: "Each round",
      points: [
        "Everyone gets the same start and end word, the same length (3 to 5 letters). For example COLD to WARM.",
        "Change one letter at a time to make a new word: COLD, CORD, WORD, WARD, WARM. Letters stay in place: no adding, removing or swapping them around.",
        "Every step must be a real, everyday word, and you can't use a word twice. Took a wrong turn? Undo your last step.",
        "Par is the fewest steps it can be done in. Each word after the start counts as a step, the end word too, so COLD to WARM above is 4 steps: par.",
        "You have 90 seconds. Reach the end word and you're locked in. Stuck? Stop where you are to bank your progress.",
      ],
    },
    {
      heading: "Scoring",
      points: [
        "Finish in par: 1,000 points. Each step over par costs 100, but finishing always scores at least 400.",
        "Speed bonus for finishing: up to 200 more, the sooner you finish the more you get.",
        "Didn't finish? Up to 300 for how close you got. It's measured by how many steps the closest word on your ladder is from the end word.",
      ],
    },
    {
      heading: "Winning",
      points: [
        "Ladders get a little longer as the game goes on.",
        "After each round you'll see everyone's ladder and one of the shortest ones. Highest total after the last round wins.",
      ],
    },
  ],
};
