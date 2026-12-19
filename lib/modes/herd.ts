import { groupsFromScored, scoreHerd, type HerdCommon, type HerdItem } from "./herd-match";
import { cached, packIds, packItem, shuffledSample, type ModeEngine } from "./shared";

const item = (id: string) => packItem<HerdItem>("herd", id);

/** Answers that mean the same for every prompt (the "_common" row). Missing row = none. */
function common(): Promise<HerdCommon> {
  return cached("herd:_common", () =>
    packItem<HerdCommon>("herd", "_common").then(
      (c) => ({ aliases: Array.isArray(c?.aliases) ? c.aliases : [] }),
      () => ({ aliases: [] }),
    ),
  );
}

export const engine: ModeEngine = {
  pick: async (n) => shuffledSample(await packIds("herd"), n),
  prompt: async (id) => ({ prompt: (await item(id)).prompt }),
  score: async (id, subs) => scoreHerd(await item(id), subs, await common()).scored,
  revealExtra: async (id, scored) => {
    const it = await item(id);
    const groups = groupsFromScored(scored).map((g) => ({
      label: g.label,
      playerIds: g.playerIds,
      herd: g.herd,
      likely: g.likely,
      points: g.points,
    }));
    return { groups, likely: it.expected };
  },
};
