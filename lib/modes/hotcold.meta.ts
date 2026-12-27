import type { ModeMeta } from "../game";

// Shipped to the browser: import types only.
export const meta: ModeMeta = {
  name: "Hot & Cold",
  tagline: "Find the secret word. You get the category, the length, and a related word to start.",
  stages: [90],
  maxAnswerLength: 40,
  placeholder: "Guess a word",
  rules: [
    {
      heading: "Each round",
      points: [
        "There's a secret word, like \u201clion\u201d or \u201cpancake\u201d. You'll see what kind of word it is, how many letters it has, and one related word that is not the answer.",
        "You have 90 seconds and up to 12 guesses. After each guess you'll see how warm it is: Burning, Hot, Warm, Lukewarm, Cool, or Cold. Cold means further off than the closest 1,000 words.",
        "The screen also says whether that guess is closer than your best, in the same neighborhood, or colder than your best. The rank is there if you want the exact number.",
        "Stuck after a cold start, or after 4 guesses? You can take one extra related word. It stays on screen and costs 150 points.",
        "Example: if the word is \u201cpancake\u201d, you might see Food or drink, 7 letters, and a related word such as \u201cyogurt\u201d. \u201cwaffle\u201d is Burning, \u201csyrup\u201d is Hot, and \u201cpiano\u201d is Cold.",
        "Typos, made-up words and repeats don't use up a guess. Plurals count as the word itself (\u201cpancakes\u201d finds \u201cpancake\u201d).",
        "Your guesses are private until the round ends.",
      ],
    },
    {
      heading: "Scoring",
      points: [
        "Find the word: 1,000 points, plus up to 200 for speed (the sooner, the more) and 10 for each guess you had left.",
        "Didn't find it? You score for your closest guess: about 700 for #1, 500 for #10, 250 for #100 and 50 for #1,000. Cold guesses score 0.",
        "The extra clue costs 150 points on that round. A score never goes below 0. The opening related word is free.",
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
