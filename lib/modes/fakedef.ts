import { AppError } from "../errors";
import { buildBallot, revealOptions, scoreBallot, VOTE_STAGE, voteOf, voteProblem, type FakedefItem } from "./fakedef-logic";
import { packIds, packItem, shuffledSample, type ModeEngine } from "./shared";

const item = (id: string) => packItem<FakedefItem>("fakedef", id);

export const engine: ModeEngine = {
  pick: async (n) => shuffledSample(await packIds("fakedef"), n),

  // Never the definition: that only appears on the ballot and in the reveal.
  prompt: async (id) => {
    const it = await item(id);
    return { word: it.word, pos: it.pos };
  },

  // Stage 0 uses the ordinary answer form. Stage 1 is the vote: the move is an option id from the ballot.
  move: async (id, ctx) => {
    if (ctx.stage !== VOTE_STAGE) throw new AppError(400, "Write your definition in the box first.");
    const ballot = buildBallot(await item(id), ctx.everyone);
    const problem = voteProblem(ballot, ctx.playerId, ctx.raw);
    if (problem) throw new AppError(400, problem);
    return { result: { vote: ctx.raw }, done: true };
  },

  // During the vote each player gets the ballot: opaque ids and text only, plus which line is theirs.
  view: async (id, ctx) => {
    if (ctx.stage !== VOTE_STAGE) return {};
    const ballot = buildBallot(await item(id), ctx.everyone);
    const me = ctx.everyone.find((s) => s.playerId === ctx.playerId);
    return {
      ballot: ballot.map((o) => ({ id: o.id, text: o.text, mine: !o.real && o.authors.includes(ctx.playerId) })),
      vote: me ? voteOf(me) : null,
      fakes: ballot.length - 1,
    };
  },

  score: async (id, subs) => scoreBallot(await item(id), subs),

  revealExtra: async (id, scored) => {
    const it = await item(id);
    return { definition: it.definition, options: revealOptions(it, scored) };
  },
};
