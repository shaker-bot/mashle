import type { ModeMeta } from "../game";

// Shipped to the browser: import types only.
export const meta: ModeMeta = {
  name: "Hot & Cold",
  tagline: "Find the secret word. Every guess tells you how close in meaning you are.",
  stages: [75],
  maxAnswerLength: 40,
  placeholder: "Guess a word",
  rules: [
    {
      heading: "Each round",
      points: [
        "There's a secret word, like \u201clion\u201d or \u201cpancake\u201d. You'll see a hint of what kind of word it is, such as \u201cAn animal\u201d.",
        "You have 75 seconds and up to 10 guesses. After each guess you'll see how close it is in meaning: its rank among the 1,000 words closest to the secret word (#1 is the very closest), or \u201ccold\u201d if it's further off than that.",
        "Example: if the word is \u201cpancake\u201d, \u201cwaffle\u201d ranks #1, \u201csyrup\u201d #4 and \u201cbreakfast\u201d #12, while \u201cpiano\u201d is cold.",
        "Typos, made-up words and repeats don't use up a guess. Plurals count as the word itself (\u201cpancakes\u201d finds \u201cpancake\u201d).",
        "Your guesses are private until the round ends.",
      ],
    },
    {
      heading: "Scoring",
      points: [
        "Find the word: 1,000 points, plus up to 200 for speed (the sooner, the more) and 10 for each guess you had left.",
        "Didn't find it? You score for your closest guess: about 700 for #1, 500 for #10, 250 for #100 and 50 for #1,000. Cold guesses score 0.",
      ],
    },
    {
      heading: "Winning",
      points: [
        "After each round you'll see the secret word, everyone's closest guess and the words closest to it. Highest total after the last round wins.",
      ],
    },
  ],
};
