import type { ModeMeta } from "../game";

// Shipped to the browser: import types only.
export const meta: ModeMeta = {
  name: "Herd",
  tagline: "Answer the prompt the way everyone else will. Matching the room scores.",
  stages: [30],
  maxAnswerLength: 40,
  placeholder: "Your answer",
  rules: [
    { heading: "Each round", points: ["Coming soon."] },
    { heading: "Scoring", points: ["Coming soon."] },
  ],
};
