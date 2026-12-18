import type { ModeMeta } from "../game";

// Shipped to the browser: import types only.
export const meta: ModeMeta = {
  name: "Hot & Cold",
  tagline: "Guess the hidden word. Each guess tells you how close in meaning you are.",
  stages: [60],
  maxAnswerLength: 40,
  placeholder: "One word",
  rules: [
    { heading: "Each round", points: ["Coming soon."] },
    { heading: "Scoring", points: ["Coming soon."] },
  ],
};
