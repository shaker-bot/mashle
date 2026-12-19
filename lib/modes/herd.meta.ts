import type { ModeMeta } from "../game";

// Shipped to the browser: import types only.
export const meta: ModeMeta = {
  name: "Herd",
  tagline: "Answer the prompt the way everyone else will. Matching the room scores.",
  stages: [30],
  maxAnswerLength: 40,
  placeholder: "Your answer",
  rules: [
    {
      heading: "Each round",
      points: [
        "Everyone sees the same open prompt, such as \u201cName a red fruit\u201d.",
        "You have 30 seconds to type one answer. Don't be clever: the aim is to say what most of the room will say.",
        "Answers that mean the same thing count as one. Capitals, plurals, small typos and common alternatives (\u201csoda\u201d, \u201cpop\u201d, \u201csoft drink\u201d) all go in the same group.",
      ],
    },
    {
      heading: "Scoring",
      points: [
        "100 points for every other player who gave the same answer as you.",
        "Herd bonus: +100 for everyone in the biggest group, if it has at least 2 people. Tied biggest groups all get it.",
        "Likely answer: +50 if your answer is one of the answers most people give to that prompt, so small rooms score too.",
        "An answer nobody else gave scores only the likely-answer bonus, if it has one. A blank scores 0.",
        "Example: three players say \u201capple\u201d and two say \u201ccherry\u201d. Each apple scores 200 + 100 herd + 50 likely = 350. Each cherry scores 100 + 50 likely = 150.",
      ],
    },
    {
      heading: "Winning",
      points: ["After each round you'll see the answers grouped, biggest herd first. Highest total after the last round wins."],
    },
  ],
};
