import { editDistance, normalize, singular, typoAllowance } from "../text";

/** One Herd round, as stored in data/packs/herd.json. */
export interface HerdItem {
  id: string;
  prompt: string;
  /** One to three answers most people are likely to give. Matching one earns a small bonus. */
  expected: string[];
  /** Groups of answers that mean the same thing for this prompt; the first is the main spelling. */
  aliases?: string[][];
  /** Words dropped from the end of an answer, so for "Name a type of cake", "carrot cake" = "carrot". */
  strip?: string[];
}

/** Shared data row "_common": equivalent answers that hold for every prompt (tv = television). */
export interface HerdCommon {
  aliases: string[][];
}

export const MATCH_POINTS = 100;
export const HERD_BONUS = 100;
export const LIKELY_BONUS = 50;

const FILLER =
  /^(some|my|your|our|his|her|their|lots of|lot of|loads of|pair of|bowl of|bag of|cup of|mug of|glass of|bottle of|piece of|slice of|box of|packet of|can of|tin of|jar of|plate of|bunch of) /;

/** An answer's words, normalized: lowercase, no filler ("a cup of tea" = "tea"), singular, "x and y" in a fixed order. */
export function herdWords(raw: string, strip: string[] = []): string {
  let s = normalize(raw);
  for (let i = 0; i < 4; i++) {
    const t = s.replace(FILLER, "").replace(/^(the|a|an) /, "");
    if (t === s) break;
    s = t;
  }
  s = singular(s);
  for (const w of strip) {
    const sw = singular(normalize(w));
    if (sw && s.endsWith(" " + sw) && s.length > sw.length + 1) s = s.slice(0, -(sw.length + 1));
  }
  if (s.includes(" and ")) s = s.split(" and ").map((p) => p.trim()).filter(Boolean).sort().join(" and ");
  return s;
}

/** The key answers are compared on: herdWords without spaces ("ice cream" = "icecream"). */
export function herdKey(raw: string, strip: string[] = []): string {
  return herdWords(raw, strip).replace(/ /g, "");
}

export interface AnswerIndex {
  /** Alias key -> the key that stands for its whole group. */
  rep: Map<string, string>;
  /** Group key -> the group's main spelling, from the pack. */
  name: Map<string, string>;
  /** Group keys of the likely answers. */
  likely: Set<string>;
  /** Keys a typo may be matched to: only this prompt's own answers, never the shared list. */
  fuzzy: string[];
  strip: string[];
}

const indexCache = new WeakMap<HerdItem, WeakMap<HerdCommon, AnswerIndex>>();
const NO_COMMON: HerdCommon = { aliases: [] };

/** Builds the lookup of known answers for a prompt. Groups that share a spelling are merged. */
export function buildIndex(item: HerdItem, common: HerdCommon = NO_COMMON): AnswerIndex {
  let byCommon = indexCache.get(item);
  const hit = byCommon?.get(common);
  if (hit) return hit;
  const parent = new Map<string, string>();
  const name = new Map<string, string>();
  const own = new Set<string>();
  const find = (k: string): string => {
    let r = k;
    while (parent.get(r) !== r) r = parent.get(r)!;
    parent.set(k, r);
    return r;
  };
  const add = (group: string[]) => {
    const keys = group.map((s) => [herdKey(s), s.trim()] as const).filter(([k]) => k);
    if (!keys.length) return;
    for (const [k, s] of keys) {
      if (!parent.has(k)) {
        parent.set(k, k);
        name.set(k, s);
      }
    }
    const root = find(keys[0][0]);
    for (const [k] of keys.slice(1)) {
      const r = find(k);
      if (r !== root) parent.set(r, root);
    }
  };
  // The prompt's own groups first, so their main spelling wins over a shared one.
  for (const g of item.aliases ?? []) add(g);
  for (const e of item.expected) add([e]);
  for (const k of parent.keys()) own.add(k);
  for (const g of common.aliases) add(g);
  const rep = new Map<string, string>();
  for (const k of parent.keys()) rep.set(k, find(k));
  // Also file each known answer under its stripped form ("carrot cake" -> "carrot") unless that's taken.
  for (const [k, s] of name) {
    const sk = herdKey(s, item.strip ?? []);
    if (sk && !rep.has(sk)) {
      rep.set(sk, rep.get(k)!);
      if (own.has(k)) own.add(sk);
    }
  }
  const likely = new Set(item.expected.map((e) => rep.get(herdKey(e))!).filter(Boolean));
  const fuzzy = [...own].filter((k) => typoAllowance(k.length) > 0); // never fuzz onto very short answers
  const idx: AnswerIndex = { rep, name, likely, fuzzy, strip: item.strip ?? [] };
  if (!byCommon) indexCache.set(item, (byCommon = new WeakMap()));
  byCommon.set(common, idx);
  return idx;
}

/** Finds the known answer group a typed answer belongs to, allowing for small typos. Null if it isn't a known answer. */
export function knownGroup(idx: AnswerIndex, raw: string): string | null {
  const full = herdKey(raw);
  if (!full) return null;
  const exact = idx.rep.get(full) ?? idx.rep.get(herdKey(raw, idx.strip));
  if (exact) return exact;
  const key = herdKey(raw, idx.strip);
  const allowance = typoAllowance(key.length);
  if (allowance === 0) return null;
  let best: string | null = null;
  let bestDist = allowance + 1;
  for (const k of idx.fuzzy) {
    const d = editDistance(key, k, allowance);
    if (d < bestDist) {
      best = idx.rep.get(k)!;
      bestDist = d;
    }
  }
  return best;
}

export interface HerdAnswer {
  playerId: string;
  raw: string | null;
  ms?: number | null;
}

export interface HerdGroup {
  key: string;
  /** Shown to players: the most common spelling in the group. */
  label: string;
  playerIds: string[];
  herd: boolean;
  likely: boolean;
  /** What each player in the group scores. */
  points: number;
}

/** Each player's group key (null for a blank answer), with unknown answers merged with each other on small typos. */
export function groupKeys(idx: AnswerIndex, answers: HerdAnswer[]): Map<string, string | null> {
  const out = new Map<string, string | null>();
  const free: { id: string; key: string }[] = [];
  for (const a of answers) {
    const raw = a.raw?.trim() ?? "";
    if (!raw || !herdKey(raw)) {
      out.set(a.playerId, null);
      continue;
    }
    const known = knownGroup(idx, raw);
    if (known) out.set(a.playerId, known);
    else free.push({ id: a.playerId, key: herdKey(raw, idx.strip) });
  }
  // Answers the pack doesn't know: same key, or a small typo apart, count as one group.
  const roots = free.map((_, i) => i);
  const find = (i: number): number => (roots[i] === i ? i : (roots[i] = find(roots[i])));
  for (let i = 0; i < free.length; i++) {
    for (let j = 0; j < i; j++) {
      const a = free[i].key;
      const b = free[j].key;
      if (a === b) {
        roots[find(i)] = find(j);
        continue;
      }
      const allowance = typoAllowance(Math.min(a.length, b.length));
      if (allowance > 0 && editDistance(a, b, allowance) <= allowance) roots[find(i)] = find(j);
    }
  }
  for (let i = 0; i < free.length; i++) out.set(free[i].id, "?" + free[find(i)].key);
  return out;
}

function capitalise(s: string): string {
  return s === s.toLowerCase() ? s.charAt(0).toUpperCase() + s.slice(1) : s;
}

/** Groups answers by meaning and scores them. Groups come biggest first. */
export function scoreHerd(item: HerdItem, answers: HerdAnswer[], common?: HerdCommon) {
  const idx = buildIndex(item, common);
  const keys = groupKeys(idx, answers);
  const members = new Map<string, HerdAnswer[]>();
  for (const a of answers) {
    const k = keys.get(a.playerId);
    if (k) members.set(k, [...(members.get(k) ?? []), a]);
  }
  const biggest = Math.max(0, ...[...members.values()].map((m) => m.length));
  const groups: HerdGroup[] = [...members].map(([key, list]) => {
    // The most common spelling, ignoring case and spacing; ties go to whoever answered first.
    const forms = new Map<string, { raw: string; n: number; first: number }>();
    list.forEach((a, i) => {
      const raw = a.raw!.trim().replace(/\s+/g, " ");
      const f = raw.toLowerCase();
      const at = a.ms ?? Number.MAX_SAFE_INTEGER - list.length + i;
      const cur = forms.get(f);
      if (cur) {
        cur.n++;
        if (at < cur.first) cur.first = at;
      } else forms.set(f, { raw, n: 1, first: at });
    });
    const top = [...forms.values()].sort((a, b) => b.n - a.n || a.first - b.first)[0];
    const herd = list.length >= 2 && list.length === biggest;
    const likely = idx.likely.has(key);
    const points = MATCH_POINTS * (list.length - 1) + (herd ? HERD_BONUS : 0) + (likely ? LIKELY_BONUS : 0);
    return { key, label: capitalise(top.raw), playerIds: list.map((a) => a.playerId), herd, likely, points };
  });
  groups.sort((a, b) => b.playerIds.length - a.playerIds.length || Number(b.likely) - Number(a.likely) || a.label.localeCompare(b.label));
  const byPlayer = new Map<string, HerdGroup>();
  for (const g of groups) for (const id of g.playerIds) byPlayer.set(id, g);
  const scored = answers.map((a) => {
    const g = byPlayer.get(a.playerId);
    if (!g) return { playerId: a.playerId, points: 0, detail: { blank: true } as Record<string, unknown> };
    return {
      playerId: a.playerId,
      points: g.points,
      detail: {
        group: g.key,
        label: g.label,
        size: g.playerIds.length,
        matches: g.playerIds.length - 1,
        herd: g.herd,
        likely: g.likely,
      } as Record<string, unknown>,
    };
  });
  return { groups, scored };
}

/** The reveal's groups, rebuilt from each player's scored detail (biggest first). */
export function groupsFromScored(scored: { playerId: string; points: number; detail: Record<string, unknown> }[]): HerdGroup[] {
  const map = new Map<string, HerdGroup>();
  for (const s of scored) {
    const d = s.detail as { group?: string; label?: string; herd?: boolean; likely?: boolean };
    if (!d.group) continue;
    const g = map.get(d.group);
    if (g) g.playerIds.push(s.playerId);
    else map.set(d.group, { key: d.group, label: d.label ?? d.group, playerIds: [s.playerId], herd: !!d.herd, likely: !!d.likely, points: s.points });
  }
  return [...map.values()].sort(
    (a, b) => b.playerIds.length - a.playerIds.length || Number(b.likely) - Number(a.likely) || a.label.localeCompare(b.label),
  );
}
