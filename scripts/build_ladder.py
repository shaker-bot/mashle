"""
Builds the Ladder Race pack: a dictionary of 3 to 5 letter words, and a few hundred start/end pairs whose shortest
ladder (one letter changed per step, every step a real word) is 3 to 6 steps through common words.

Inputs (all treated as data):
  --scowl DIR   the wordlist-english npm package (SCOWL word lists split by size level: 10, 20, 35, 40, 50, ...)
  --freq FILE   a word frequency list, one "word count" per line, most frequent first
                (FrequencyWords en_50k.txt from github.com/hermitdave/FrequencyWords, or the top 50,000 words of the
                wordfreq Python package written out in the same format)
  --block FILE  the naughty-words npm package's en.json (a list of rude words to leave out)
  --glove FILE  optional: GloVe vectors (glove-wiki-gigaword-300, gzipped text). Used only to prefer start/end pairs
                that are related in meaning (cold/warm, seed/tree); without it pairs are ranked on frequency alone.

Word lists:
  accepted  every lowercase SCOWL word up to size 50 (American, British and shared spellings). Any of these is a
            valid step, so a player who knows a less common word isn't punished for it.
  common    SCOWL size 35 or below that is also in the top FREQ_RANK words of the frequency list. Ladders are
            designed through these only, so the example path never needs an obscure word.
  ends      start and end words: SCOWL size 20, frequent, not a plural or past tense, and family-friendly.

A pair is kept when its shortest ladder is MIN_PAR to MAX_PAR steps through common words AND no shorter ladder
exists through the accepted words, so "par" is always the true shortest (nobody can beat it).

Pairs already in the output file are kept as they are (the site tracks used questions by id); new ones are added until
the pack reaches TARGET.

Output: data/packs/ladder.json
  {"id": "_dict", "words": {"3": "ace act ...", "4": ..., "5": ...}}       the accepted list, for the server
  {"id": "l4-cold-warm", "start": "cold", "end": "warm", "par": 4, "path": [...], "ways": 6, "level": 1}

Usage:
  python3 -I scripts/build_ladder.py --scowl /tmp/ladder-dl/wl/package --freq /tmp/ladder-dl/en_50k.txt \
    --block /tmp/ladder-dl/nw/package/en.json --glove /tmp/hotcold-dl/glove300.gz
"""
import argparse
import gzip
import json
import os
import random
from collections import Counter, deque

LENGTHS = (3, 4, 5)
ACCEPT_LEVEL = 50
COMMON_LEVEL = 35
COMMON_RANK = 20000
END_LEVEL = 20
END_RANK = 12000
MIN_PAR, MAX_PAR = 3, 6
TARGET = 1500
# Share of each word length among the pairs.
LENGTH_MIX = {3: 0.22, 4: 0.48, 5: 0.30}
# How many times one word may be a start or an end word across the whole pack.
MAX_USES = 6
# Least related in meaning (cosine of word vectors) two words picked by the script may be.
MIN_SIM = 0.12

# Rude, unkind or grown-up words the naughty-words list misses. Never accepted as a step.
EXTRA_BLOCK = set("""
arse arses arsed bum bums butt butts crap crappy damn damned dang darn fart farts farty hell piss pissy prat prick
pricks slag slags tart tarts turd turds wank wanks dyke dykes homo homos fag fags jap japs wop wops gook spaz
spic spick chink twit nazi nazis pimp pimps porn porno boob boobs tits titty horny sexy sexed slut sluts whore
skank bitch bitchy bonk bonks shag shags git gits sod sods poof poofs queer pube pubes coke booze boozy
""".split())

# Fine as steps but not as a round's start or end word: violence, drink and drugs, and words that read awkwardly.
END_BLOCK = set("""
gun guns kill dead die died dies death dying bomb bombs war wars hate hated knife stab shot shoot blood bleed bled
gore grave grief corpse sin sins evil devil hell god gods pray beer wine drunk drug drugs weed pot rum gin vodka
sex gay fat ugly dumb stupid idiot fool moron loser lie lies liar rape cult slave fake jail cop cops nun nuns pope
bra bras nude naked body bust lust sexy thug punch whip slap fist fight fired bully harm hurt pain vomit puke poop
pee pees poo spit snot crazy insane cuss swear curse virus plague cancer tumor toxic poison cigar smoke vape bet
bets debt debts dole tax taxes jerk bum bully kill tit tits ass asses huh lousy rid tying cries flies sent
""".split())

# Function words: fine as steps, but a round from BUT to TOO is no fun.
FUNCTION_WORDS = set("""
the and but for nor yet not are was has had his her him she they them then than that this thus what when who whom
why how any all our out off too very just much many more most less some such been were have will would could
should shall must also else here there where these those whose while with from into onto upon among along about
still never ever only both each same said says did does done made came gone went took told gave given taken
being may can get got let put say see yes hey own ago per via its you your who which whom whose ours mine
yours their theirs itself onto unto till until like likes than once even ever soon next last least
quite other others later whole alone being cease while among ready daily carry fewer thus whom
seen known shown heard meant tried told sold held felt fell left lost paid laid led ran saw won ate sat
taken eaten drawn grown blown flown thrown broke spoke chose stole drove woke wore tore bore
""".split())

# Odd entries (abbreviations, letter names, fragments) that sneak into the size-35 list.
NOT_WORDS = set("""
hes ifs ins mas pas non dos chi cox ken pap ups tis twas aint dont cant wont isnt hadnt yall
ohm ohms ism isms ave etc mph rpm vac vacs mic mics bio bios demo memo
""".split())

# Real words, but names first (Mike, Don), dated, or odd enough that a designed ladder shouldn't need them.
# Players may still use them as steps.
NOT_COMMON = set("""
mike don dons bob bobs pat jack nick harry matt tong tongs tang wive wives cosy goon goons mace prise sire hale gill
morn punt pew pews con cons ion ions lee tee tees ado aye rue roe nil hem hew sow sew tyre plow liter cuter inter
lads lass moot toot woof wan sob sod sly gab gob nab pap fez yen ken kin coo boo bop dud wad eave fend rend
""".split())

# Pairs that read nicely together, tried first. Anything that doesn't make a 3 to 6 step ladder is skipped.
NICE_PAIRS = """
cold warm, head tail, cat dog, pig sty, ape man, dry wet, new old, egg hen, ink pen, sea bay, sun fog, cup mug,
hard easy, fish bird, lion bear, slow fast, rise fall, lose find, give take, word game, five four, nine five,
boat ship, rain snow, pond lake, seed tree, tree wood, moon star, sand rock, dusk dawn, east west, wild tame,
lead gold, pink blue, blue gold, hand foot, head foot, door gate, wall door, fire wood, fire coal, iron rust,
rose bush, leaf tree, wind kite, kite bird, bake cake, cook food, bean pod, corn meal, frog pond, duck pond,
swan lake, toad frog, mole hole, bear cave, wasp nest, bird nest, worm soil, foal mare, colt mare, milk cake,
black white, heavy light, sleep dream, stone bread, flour bread, cloud storm, apple peach, lemon grape, river ocean,
happy smile, smile laugh, sweet sugar, toast bread, plant grass, shirt dress, chair table, horse sheep,
mouse cheese, train plane, beach shore, north south, earth stars, sheep goats, peach plums, bake bread,
crow dove, ship port, sail boat, mast sail, card deck, dice game, ball game, kick ball, bowl dish, fork dish,
salt lake, mint leaf, rice bowl, soup bowl, pear tree, lime tree, palm tree, hill vale, gold mine, coal mine,
nose face, lip mouth, hair comb, sock shoe, boot shoe, hat cap, coat cape, wool coat, silk gown, ring band,
bell ring, tick tock, ping pong, yes not, hot pot, mud pie, tea cup, jam pot, bun bap, bug ant, fox den,
cow pen, owl eye, bee hive, ant hill, mop pan, bat ball, pea pod, oak elm, fig jam, ham egg, sky sea,
dawn noon, noon dusk, week year, spring, warm cool, cool cold, lamp dark, dark dawn, sink swim, swim walk,
walk ride, read book, book page, page line, line word, poem song, song tune, harp lute, drum beat, tune note,
mild wild, calm wind, wave tide, tide sand, sand dune, snow melt, frost thaw, sleet hail, mist rain, cloud rains,
bread crumb, cream crust, crust bread, maple cedar, birch maple, beech birch, petal stem, seed root, root stem,
stem leaf, fruit seeds, berry fruit, honey bees, steam boils, flame spark, spark light, night light, sleep night,
dream sleep, early later, short tall, tall wide, wide deep, deep high, high wind, kind nice, glad sad,
play work, work rest, rest wake, wake sleep, fast lazy, find seek, hide seek, ask tell, tell show, show hide,
""".replace("\n", " ")


def load_scowl(d):
    """Each word's smallest SCOWL size level, and the words spelled the same in every variant of English."""
    level = {}
    shared = set()
    for variant in ("english", "american", "british"):
        for lv in (10, 20, 35, 40, 50, 55, 60, 70):
            path = os.path.join(d, f"{variant}-words-{lv}.json")
            if not os.path.exists(path):
                continue
            with open(path, encoding="utf8") as f:
                for w in json.load(f):
                    if w.isascii() and w.isalpha() and w.islower() and len(w) in LENGTHS:
                        level[w] = min(level.get(w, 99), lv)
                        if variant == "english":
                            shared.add(w)
    return level, shared


def load_names(d):
    """Lowercased proper nouns (capitalised entries) from the common SCOWL levels."""
    names = set()
    for variant in ("english", "american", "british"):
        for lv in (10, 20, 35, 40, 50):
            path = os.path.join(d, f"{variant}-words-{lv}.json")
            if os.path.exists(path):
                with open(path, encoding="utf8") as f:
                    names |= {w.lower() for w in json.load(f) if w[:1].isupper() and w.isalpha()}
    return names


def load_rank(path):
    rank = {}
    with open(path, encoding="utf8") as f:
        for i, line in enumerate(f):
            parts = line.split()
            if parts:
                rank.setdefault(parts[0].lower(), i + 1)
    return rank


def neighbours_index(words):
    """Maps every word to the words one letter away, via wildcard buckets ("c_ld")."""
    buckets = {}
    for w in words:
        for i in range(len(w)):
            buckets.setdefault(w[:i] + "_" + w[i + 1 :], []).append(w)
    nb = {w: [] for w in words}
    for group in buckets.values():
        for a in group:
            for b in group:
                if a != b:
                    nb[a].append(b)
    return nb


def bfs(nb, src):
    dist = {src: 0}
    q = deque([src])
    while q:
        w = q.popleft()
        for v in nb[w]:
            if v not in dist:
                dist[v] = dist[w] + 1
                q.append(v)
    return dist


def is_inflection(w, accepted):
    if w.endswith("s") and not w.endswith("ss") and (w[:-1] in accepted or (w.endswith("es") and w[:-2] in accepted)):
        return True
    if w.endswith("ed") and (w[:-2] in accepted or w[:-1] in accepted or (len(w) > 4 and w[-3] == w[-4] and w[:-3] in accepted)):
        return True
    if w.endswith("ing") and (w[:-3] in accepted or w[:-3] + "e" in accepted):
        return True
    return False


def best_path(nb, start, end, rank, dist_from_end):
    """One shortest ladder, preferring the most familiar words at each step."""
    path = [start]
    w = start
    while w != end:
        nxt = [v for v in nb[w] if dist_from_end.get(v, 99) == dist_from_end[w] - 1]
        w = min(nxt, key=lambda v: (rank.get(v, 10**9), v))
        path.append(w)
    return path


def count_paths(nb, start, end, dist_from_end):
    ways = {end: 1}
    for d in range(1, dist_from_end[start] + 1):
        for w, dw in dist_from_end.items():
            if dw == d:
                ways[w] = sum(ways.get(v, 0) for v in nb[w] if dist_from_end.get(v) == d - 1)
    return ways[start]


def load_glove(path, wanted):
    vecs = {}
    with gzip.open(path, "rt", encoding="utf8") as f:
        for line in f:
            sp = line.find(" ")
            w = line[:sp]
            if w in wanted and w not in vecs:
                vals = [float(x) for x in line[sp + 1 :].split()]
                if len(vals) > 2:
                    n = sum(x * x for x in vals) ** 0.5 or 1.0
                    vecs[w] = [x / n for x in vals]
                    if len(vecs) == len(wanted):
                        break
    return vecs


def level_of(par, length, ways):
    """1 easy, 2 medium, 3 hard: longer ladders, longer words and fewer routes are harder."""
    if par == 6 or (par == 5 and (length == 5 or ways <= 2)):
        return 3
    if length < 5 and (par == 3 or (par == 4 and ways >= 4)):
        return 1
    return 2


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--scowl", required=True)
    ap.add_argument("--freq", required=True)
    ap.add_argument("--block", required=True)
    ap.add_argument("--glove")
    ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "..", "data", "packs", "ladder.json"))
    ap.add_argument("--seed", type=int, default=7)
    args = ap.parse_args()
    rng = random.Random(args.seed)

    level, shared = load_scowl(args.scowl)
    rank = load_rank(args.freq)
    with open(args.block, encoding="utf8") as f:
        block = {w.lower() for w in json.load(f) if isinstance(w, str)} | EXTRA_BLOCK
    # Plurals of blocked words go too.
    block |= {w + "s" for w in block} | {w + "es" for w in block}

    accepted = {w for w, lv in level.items() if lv <= ACCEPT_LEVEL and w not in block and w not in NOT_WORDS}
    # The frequency list is lowercased, so names (Matt, Mike, Don) look common; trust it only for non-names.
    names = load_names(args.scowl)
    common = {
        w for w in accepted
        if w not in END_BLOCK and w not in NOT_COMMON and w in shared
        and (level[w] <= 10 or w not in names)
        and (level[w] <= END_LEVEL or (level[w] <= COMMON_LEVEL and rank.get(w, 10**9) <= COMMON_RANK))
    }
    ends = {
        w for w in common
        if level[w] <= END_LEVEL and rank.get(w, 10**9) <= END_RANK and w not in FUNCTION_WORDS and w not in names
        and not is_inflection(w, accepted)
    }

    vecs = {}
    if args.glove:
        print("reading GloVe vectors ...")
        vecs = load_glove(args.glove, ends)
        print(f"  {len(vecs)} of {len(ends)} end words have vectors")

    def sim(a, b):
        va, vb = vecs.get(a), vecs.get(b)
        return sum(x * y for x, y in zip(va, vb)) if va and vb else 0.0

    nice = []
    for chunk in NICE_PAIRS.split(","):
        ws = chunk.split()
        if len(ws) == 2:
            nice.append(tuple(ws))

    existing = []
    if os.path.exists(args.out):
        with open(args.out, encoding="utf8") as f:
            existing = [x for x in json.load(f) if x["id"] != "_dict"]

    items = [
        {
            "id": "_dict",
            "words": {str(n): " ".join(sorted(w for w in accepted if len(w) == n)) for n in LENGTHS},
        }
    ]
    stats = {}
    for n in LENGTHS:
        acc_n = sorted(w for w in accepted if len(w) == n)
        com_n = sorted(w for w in common if len(w) == n)
        nb_acc = neighbours_index(acc_n)
        nb_com = neighbours_index(com_n)
        end_n = sorted(w for w in ends if len(w) == n and nb_com.get(w))
        # Distances from every end word, through common words and through all accepted words.
        d_com = {w: bfs(nb_com, w) for w in end_n}
        d_acc = {w: bfs(nb_acc, w) for w in end_n}

        def valid(a, b):
            if a not in d_com or b not in d_com or a == b:
                return None
            dc = d_com[b].get(a)
            if dc is None or not (MIN_PAR <= dc <= MAX_PAR) or d_acc[b].get(a) != dc:
                return None
            return dc

        cands = []
        seen = set()
        for a, b in nice:
            if len(a) == n and valid(a, b) and (a, b) not in seen:
                seen.add((a, b))
                cands.append((10.0, a, b))
        for i, a in enumerate(end_n):
            for b in end_n[i + 1 :]:
                if valid(a, b):
                    # Related words first, then familiar words; a little noise keeps it from being too samey.
                    s = sim(a, b) - 0.00002 * (rank.get(a, 0) + rank.get(b, 0)) + rng.random() * 0.05
                    if sim(a, b) >= MIN_SIM or not vecs:
                        cands.append((s, a, b))
        cands.sort(reverse=True)

        want = round(TARGET * LENGTH_MIX[n])
        pars = Counter()
        par_cap = {3: 0.32, 4: 0.34, 5: 0.24, 6: 0.14}
        uses = Counter()
        chosen = [x for x in existing if len(x["start"]) == n]
        taken = {frozenset((x["start"], x["end"])) for x in chosen}
        for x in chosen:
            pars[x["par"]] += 1
            uses.update((x["start"], x["end"]))
        for s, a, b in cands:
            if len(chosen) >= want:
                break
            if uses[a] >= MAX_USES or uses[b] >= MAX_USES or frozenset((a, b)) in taken:
                continue
            par = valid(a, b)
            if s < 10 and pars[par] >= par_cap[par] * want + 1:
                continue
            # The more familiar word starts, unless the hand-picked order says otherwise.
            if s < 10 and rank.get(b, 10**9) < rank.get(a, 10**9) and rng.random() < 0.5:
                a, b = b, a
            dist_end = d_com[b]
            path = best_path(nb_com, a, b, rank, dist_end)
            ways = count_paths(nb_com, a, b, dist_end)
            uses[a] += 1
            uses[b] += 1
            taken.add(frozenset((a, b)))
            pars[par] += 1
            chosen.append(
                {
                    "id": f"l{n}-{a}-{b}",
                    "start": a,
                    "end": b,
                    "par": par,
                    "path": path,
                    "ways": ways,
                    "level": level_of(par, n, ways),
                    "sim": round(sim(a, b), 3),
                }
            )
        stats[n] = (len(acc_n), len(com_n), len(end_n), len(cands), len(chosen), dict(sorted(pars.items())))
        items.extend(chosen)

    if os.environ.get("LADDER_DEBUG"):
        for it in items[1:]:
            print(it.get("sim", "kept"), it["start"], it["end"], it["par"], " ".join(it["path"][1:-1]))
    for it in items[1:]:
        it.pop("sim", None)
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf8") as f:
        f.write("[\n" + ",\n".join(json.dumps(it, separators=(",", ":")) for it in items) + "\n]\n")
    for n, (acc, com, end, cand, chosen, pars) in stats.items():
        print(f"{n} letters: {acc} accepted, {com} common, {end} end words, {cand} candidate pairs, {chosen} chosen, par {pars}")
    lv = Counter(it["level"] for it in items[1:])
    print(f"{len(items) - 1} pairs, levels {dict(sorted(lv.items()))} -> {args.out}")


if __name__ == "__main__":
    main()
