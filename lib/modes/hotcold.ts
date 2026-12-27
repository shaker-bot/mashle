import { AppError } from "../errors";
import {
  hintUnlocked,
  HINT_COST,
  HINT_MOVE,
  isHintMove,
  judgeGuess,
  MAX_GUESSES,
  prepareTarget,
  prepareVocab,
  scoreGuesses,
  type HotColdItem,
  type Target,
  type Vocab,
} from "./hotcold-core";
import { cached, packItem, packPool, shuffledSample, type ModeEngine, type Move } from "./shared";

const HARD = /^(An action|A describing word)/;

/** Parsed once per server instance (and again after the shared cache's 10 minutes). */
function target(id: string): Promise<Target> {
  return cached(`hc:t:${id}`, async () => prepareTarget(await packItem<HotColdItem>("hotcold", id)));
}

function vocab(): Promise<Vocab> {
  return cached("hc:vocab", async () => prepareVocab((await packItem<{ words: string }>("hotcold", "_vocab")).words));
}

/**
 * n targets with a spread of categories: about one round in five is a (harder) verb or describing word, and the
 * rest come one per category in turn, so a game doesn't get three animals in a row.
 */
export function planRounds(items: { id: string; category: string }[], n: number): string[] {
  const hard = items.filter((i) => HARD.test(i.category)).map((i) => i.id);
  const byCategory = new Map<string, string[]>();
  for (const i of items) if (!HARD.test(i.category)) byCategory.set(i.category, [...(byCategory.get(i.category) ?? []), i.id]);
  const wantHard = Math.min(hard.length, Math.round(n / 5));
  const queues = shuffledSample([...byCategory.values()].map((ids) => shuffledSample(ids, ids.length)), byCategory.size);
  const easy: string[] = [];
  while (easy.length < n - wantHard && queues.some((q) => q.length)) {
    for (const q of queues) if (q.length && easy.length < n - wantHard) easy.push(q.pop()!);
  }
  const picked = [...easy, ...shuffledSample(hard, Math.max(wantHard, n - easy.length))];
  // Keep the first round friendly: a hard word never comes first.
  const order = shuffledSample(picked, picked.length);
  const firstEasy = order.findIndex((id) => easy.includes(id));
  if (firstEasy > 0) [order[0], order[firstEasy]] = [order[firstEasy], order[0]];
  return order.slice(0, n);
}

interface ShownGuess {
  word: string;
  rank: number | null;
  hit: boolean;
}

function guessesOf(moves: Move[] | undefined): ShownGuess[] {
  return (moves ?? [])
    .filter((m) => m.stage === 0 && !isHintMove(m))
    .map((m) => ({ word: String(m.result.word ?? m.raw), rank: (m.result.rank as number | null) ?? null, hit: !!m.result.hit }));
}

function hintOf(moves: Move[] | undefined): string | null {
  const taken = (moves ?? []).find((m) => m.stage === 0 && isHintMove(m));
  return taken ? String(taken.result.hint ?? "") || null : null;
}

export const engine: ModeEngine = {
  pool: packPool("hotcold", "category"),
  plan: (items, n) => planRounds(items.map((i) => ({ id: i.id, category: i.group ?? "" })), n),

  prompt: async (id) => {
    const t = await target(id);
    return { category: t.category, letters: t.letters, starter: t.starter, guesses: MAX_GUESSES };
  },

  move: async (id, ctx) => {
    const tried = guessesOf(ctx.mine).map((g) => g.word);
    const [t, v] = await Promise.all([target(id), vocab()]);
    if (ctx.raw === HINT_MOVE) {
      if (hintOf(ctx.mine)) throw new AppError(409, "You already have the extra clue.");
      if (!t.hint) throw new AppError(409, "There's no extra clue for this word.");
      if (!hintUnlocked(guessesOf(ctx.mine))) throw new AppError(409, "The extra clue unlocks once you're stuck.");
      return { result: { hint: t.hint, left: Math.max(0, MAX_GUESSES - tried.length) } };
    }
    if (tried.length >= MAX_GUESSES) throw new AppError(409, "You're out of guesses this round.");
    const r = judgeGuess(t, v, ctx.raw, tried);
    const result = { word: r.word, rank: r.hit ? 0 : r.rank, hit: r.hit, left: r.left };
    if (r.hit) return { result, lockIn: t.word };
    if (r.left === 0) {
      // Out of guesses: lock in the closest one.
      const best = scoreGuesses(t, [...(ctx.mine ?? []), { raw: r.word, result, ms: 0 }]).best;
      return { result, lockIn: best ?? r.word };
    }
    return { result };
  },

  view: async (_id, ctx) => {
    const me = ctx.everyone.find((s) => s.playerId === ctx.playerId);
    const guesses = guessesOf(me?.moves);
    const hint = hintOf(me?.moves);
    return {
      guesses,
      left: Math.max(0, MAX_GUESSES - guesses.length),
      done: me?.raw != null,
      hint,
      hintReady: !hint && hintUnlocked(guesses),
    };
  },

  score: async (id, subs) => {
    const t = await target(id);
    return subs.map((s) => {
      const moves = (s.moves ?? []).filter((m) => m.stage === 0);
      const r = scoreGuesses(t, moves);
      return {
        playerId: s.playerId,
        points: r.points,
        detail: { hit: r.hit, best: r.best, rank: r.rank, guesses: r.guesses, hinted: r.hinted, hintCost: r.hinted ? HINT_COST : 0 },
      };
    });
  },

  revealExtra: async (id) => {
    const t = await target(id);
    return { target: t.word, category: t.category, top: t.top.map(([word, rank]) => ({ word, rank })) };
  },
};
