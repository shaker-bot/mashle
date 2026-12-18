/** Lowercase, strip accents, punctuation and leading articles so "The Beatles!" matches "beatles". */
export function normalize(raw: string): string {
  return raw
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/^(the|a|an) /, "");
}

/** A rough singular form, so "apples", "cherries" and "boxes" match "apple", "cherry" and "box". */
export function singular(word: string): string {
  return word
    .split(" ")
    .map((w) => {
      if (w.length <= 3) return w;
      if (w.endsWith("ies")) return w.slice(0, -3) + "y";
      if (/(ches|shes|xes|sses|zes)$/.test(w)) return w.slice(0, -2);
      if (w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us") && !w.endsWith("is")) return w.slice(0, -1);
      return w;
    })
    .join(" ");
}

/** The key two answers are compared on: normalized, singular, spaces removed ("ice cream" = "icecream"). */
export function answerKey(raw: string): string {
  return singular(normalize(raw)).replace(/ /g, "");
}

/** Optimal string alignment distance (Levenshtein plus adjacent swaps), stopping early past `max`. */
export function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows: number[][] = [];
  for (let i = 0; i <= a.length; i++) {
    rows.push(new Array(b.length + 1).fill(0));
    rows[i][0] = i;
  }
  for (let j = 0; j <= b.length; j++) rows[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, rows[i - 2][j - 2] + 1);
      rows[i][j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > max) return max + 1;
  }
  return rows[a.length][b.length];
}

/** How many typos an answer of this length may have and still count. */
export function typoAllowance(len: number): number {
  if (len < 5) return 0;
  if (len < 9) return 1;
  return 2;
}
