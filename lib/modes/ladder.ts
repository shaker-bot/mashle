import { db } from "../db";
import { AppError } from "../errors";
import { meta } from "./ladder.meta";
import {
  checkStep,
  distancesTo,
  planLevels,
  replay,
  scoreLadder,
  STOP,
  UNDO,
  type LadderPuzzle,
} from "./ladder-core";
import { cached, NO_CLUES, packItem, shuffledSample, type ModeEngine } from "./shared";

interface LadderDict {
  /** Accepted words by length, space-separated: {"3": "ace act ...", "4": ..., "5": ...}. */
  words: Record<string, string>;
}

const ROUND_MS = meta.stages[0] * 1000;

const puzzle = (id: string) => packItem<LadderPuzzle>("ladder", id);

const dictSets = new WeakMap<LadderDict, Map<number, Set<string>>>();

/** The accepted word list for one length (a shared pack row, built once per server instance). */
async function wordsOfLength(n: number): Promise<Set<string>> {
  const dict = await packItem<LadderDict>("ladder", "_dict");
  let byLen = dictSets.get(dict);
  if (!byLen) {
    byLen = new Map();
    for (const [len, list] of Object.entries(dict.words)) byLen.set(Number(len), new Set(list.split(" ")));
    dictSets.set(dict, byLen);
  }
  return byLen.get(n) ?? new Set();
}

/** Steps from every accepted word to a round's end word (for partial credit). */
function distances(p: LadderPuzzle): Promise<Map<string, number>> {
  return cached(`ladder-dist:${p.end}`, async () => distancesTo(p.end, await wordsOfLength(p.end.length)));
}

export const engine: ModeEngine = {
  pick: async (n) => {
    const rows = await db()<{ id: string; level: string | null }[]>`
      select id, data->>'level' as level from pack_items where mode = 'ladder' and active and left(id, 1) <> '_'`;
    if (rows.length === 0) throw new AppError(503, NO_CLUES);
    const byLevel = new Map<number, string[]>();
    for (const r of rows) {
      const lv = Number(r.level) || 2;
      byLevel.set(lv, [...(byLevel.get(lv) ?? []), r.id]);
    }
    const plan = planLevels(n);
    const out: string[] = [];
    for (const lv of [1, 2, 3]) {
      const want = plan.filter((x) => x === lv).length;
      const pool = (byLevel.get(lv) ?? []).filter((id) => !out.includes(id));
      out.push(...shuffledSample(pool.length ? pool : rows.map((r) => r.id), want));
    }
    return out;
  },

  prompt: async (id) => {
    const p = await puzzle(id);
    return { start: p.start, end: p.end, len: p.start.length, par: p.par };
  },

  move: async (id, ctx) => {
    const p = await puzzle(id);
    const steps = replay(ctx.mine);
    const raw = ctx.raw.trim().toLowerCase();
    if (raw === UNDO) {
      if (!steps.length) throw new AppError(400, "Nothing to undo yet.");
      steps.pop();
      return { result: { ladder: steps, undone: true } };
    }
    if (raw === STOP) {
      return { result: { ladder: steps, stopped: true }, lockIn: [p.start, ...steps].join(" ").toUpperCase() };
    }
    const words = await wordsOfLength(p.start.length);
    const word = checkStep(p, steps, raw, (w) => words.has(w));
    steps.push(word);
    const finished = word === p.end;
    return {
      result: { ladder: steps, word, finished },
      ...(finished ? { lockIn: [p.start, ...steps].join(" ").toUpperCase() } : {}),
    };
  },

  view: async (_id, ctx) => {
    const me = ctx.everyone.find((s) => s.playerId === ctx.playerId);
    const steps = replay(me?.moves);
    return { ladder: steps, locked: me?.raw != null };
  },

  score: async (id, subs) => {
    const p = await puzzle(id);
    const dist = await distances(p);
    return subs.map((s) => {
      const steps = replay(s.moves);
      const r = scoreLadder(p, steps, s.ms, ROUND_MS, (w) => dist.get(w));
      return {
        playerId: s.playerId,
        points: r.points,
        detail: {
          ladder: [p.start, ...steps],
          finished: r.finished,
          steps: r.steps,
          par: p.par,
          away: r.away,
          base: r.base,
          speed: r.speed,
          stopped: !r.finished && s.raw !== null,
        },
      };
    });
  },

  revealExtra: async (id) => {
    const p = await puzzle(id);
    return { path: p.path, par: p.par };
  },
};
