import { answerKey, editDistance, normalize, typoAllowance } from "../text";

/** "What is" and friends are welcome but never required. */
const QUESTION = /^(what|who|where|when)(s| is| are| was| were) (?=.)/;

function keys(raw: string): string[] {
  const text = normalize(raw.replace(/\+\+/g, "plusplus"));
  return [...new Set([text, text.replace(QUESTION, "")].map(answerKey))].filter(Boolean);
}

/** Whether a typed answer matches one of the accepted ones, allowing small typos in longer words but never in numbers. */
export function isCorrect(accepted: string[], raw: string): boolean {
  const given = keys(raw);
  return accepted.some((a) => {
    const want = answerKey(a.replace(/\+\+/g, "plusplus"));
    const allowed = /\d/.test(want) ? 0 : typoAllowance(want.length);
    return given.some((g) => g === want || (allowed > 0 && !/\d/.test(g) && editDistance(g, want, allowed) <= allowed));
  });
}
