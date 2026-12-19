import type { ModeMeta } from "../game";

// Shipped to the browser: import types only.
export const meta: ModeMeta = {
  name: "Fake Definitions",
  tagline: "Invent a believable definition for a strange real word, then spot the real one.",
  // Writing, then voting. Each part ends early once everyone is done.
  stages: [75, 40],
  revealSeconds: 25,
  maxAnswerLength: 140,
  placeholder: "Your fake definition",
  rules: [
    {
      heading: "Each round",
      points: [
        "Everyone sees the same real but little-known word, such as \u201cgongoozler (noun)\u201d.",
        "Write: you have 75 seconds to make up a definition that sounds real. One go, up to 140 characters.",
        "Vote: everyone's definitions and the real one are shuffled into a list. You have 40 seconds to pick the one you think is real. You can't vote for your own.",
        "Nobody sees who wrote what until the reveal. You can still vote if you didn't write one.",
      ],
    },
    {
      heading: "Scoring",
      points: [
        "500 points for voting for the real definition.",
        "250 points for every player who votes for your fake.",
        "If two players write the same thing, it's listed once and both share the credit.",
        "If your definition is basically the real one, you knew the word: you get 100 bonus points and it's merged with the real one.",
      ],
    },
    {
      heading: "Winning",
      points: ["After each vote you'll see the real meaning, who wrote each fake and who fell for it. Highest total wins."],
    },
  ],
};
