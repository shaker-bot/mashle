"""
Builds the Hot & Cold pack: for every target word, its 1,000 nearest real words in meaning, in rank order,
so the game needs no word vectors at runtime.

Inputs:
  data/hotcold-targets.txt    the hand-picked target words, one per line (# comments allowed)
  GloVe 300d vectors          glove-wiki-gigaword-300 (gensim-data release on GitHub), plain text, gzipped:
                              https://github.com/RaRe-Technologies/gensim-data/releases/download/
                              glove-wiki-gigaword-300/glove-wiki-gigaword-300.gz
  An English word list        JSON array (index.json of the an-array-of-english-words npm package),
                              so names, typos and abbreviations in GloVe don't count as words

Output:
  data/packs/hotcold.json     [{"id": "_vocab", "words": "the of and ..."},          accepted guesses
                               {"id": "dog", "target": "dog", "near": "puppy cat pet ...", "top": [...10 words...],
                                "hits": ["dogs"], "forms": ["doggy"]}, ...]
    near   the target's 1,000 nearest words, space-separated, closest first (rank 1 = first word).
           No stopwords, no blocked words, no forms of the target.
    category  shown to players as a hint ("An animal"), from the "## " headings in the targets file.
    hits   other forms that count as guessing the target: plurals, plus verb forms for actions (ran, running)
           and -er/-est for describing words.
    top    the 10 closest words shown in the reveal, as [word, rank] (skipping plurals of words already shown,
           and a few words not for a family room).
    forms  words built on the target (painter for paint); the game refuses them with a hint, using no guess.
    letters  length of the secret, shown at the start of the round.
    starter  a related word from ranks 80 to 180, labelled as related, not the answer. Omitted if none is safe.
    hint     a closer related word from ranks 25 to 50, for the optional extra clue. Omitted if none is safe.
    words  (_vocab only) every accepted guess, most common first: real words among GloVe's top VOCAB_SIZE,
           minus blocked words. A real word outside a target's near list is "cold".

Usage:
  python3 -I scripts/build_hotcold.py --glove /tmp/hotcold-dl/glove300.gz --words /tmp/hotcold-dl/words/package/index.json
  python3 -I scripts/build_hotcold.py --refresh-clues   # add letters/starter/hint to the current pack, no GloVe
"""
import argparse
import gzip
import json
import os
import re
import sys

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
from build_chainle import BLOCKED as CHAINLE_BLOCKED, STOPWORDS  # noqa: E402

VOCAB_SIZE = 60000  # GloVe lines (most frequent first) that can be guesses; past ~60k it is mostly names and rare words
TOP_K = 1000  # ranked words kept per target; anything further is "cold"
FORM_SIM = 0.4  # a word built on the target this close is a "form" (paint -> painter); further, a plain word (moth -> mother)
DERIVED = ("er", "ers", "ing", "ings", "ed", "y", "ie", "ies", "ish", "ness", "ful", "less", "ly", "like", "ier", "iest", "ily", "s", "es")
STARTER_RANKS = (80, 180)  # middle of the near list: a neighbourhood, not a synonym
HINT_RANKS = (25, 50)  # closer than the starter, still not the answer
COMMON_CUTOFF = 18000  # prefer everyday words: GloVe frequency rank under this
FILLER_CUTOFF = 1200  # skip ultra-common news words such as "show", "named", "today"
# News-text filler that shows up near almost everything and doesn't point at a neighbourhood.
GENERIC = set("""
time times year years day days week weeks month months people person way ways thing things part parts
good great little right left long high small large early later next last first many much even still
also just only well back area areas city world life home work place point case fact kind sort type
number group state country government company family years using taken take come came going went
make made making want wants tell told think thought know known look looking looked
girl boy man woman men women child children guy guys kid kids
""".split())

# On top of Chainle's list: rude or adult words that can't be guessed at all (they're "not a word").
BLOCKED = CHAINLE_BLOCKED | set("""
sexually sexuality erotic prostitute prostitutes prostitution brothel stripper strippers condom condoms orgasm
pornography pornographic masturbation intercourse genital genitals pubic testicles nipple nipples viagra fetish
incest pedophile pedophilia molested molestation molesting rapes raping bitches bastards goddamn dick dicks cock
cocks pussy tits ass asses arse asshole crappy shitty fucking fucked pissed slutty whores hooker hookers kinky
horny nudity nigger nigga negro faggot fag fags retard retarded spastic midget dyke tranny
""".split())
# Fine to guess, but never shown to the room in a reveal's closest-words list.
HIDDEN = set("""
drugs drug opium narcotics crackhead stoned weed ecstasy booze vodka whiskey tequila beer beers wine wines liquor
alcohol alcoholic drunken hangover cigarette cigarettes tobacco cigar cigars smoking bloody damned hells piss
naked lingerie bra bras panties underwear thong abortion suicidal suicides murders murderer murderers homicide
slaughter massacre corpse corpses dead death deaths die died dying killer killers assassin assassination torture
tortured execution executed executions hanged gunman gunmen gunfire shooting shootings shooter grenade grenades
explosive explosives terror jihad jihadist taliban satan satanic devil demon demons lust slave slaves slavery
racist racism nazism holocaust blood weapon weapons rifles pistols ammunition bullet bullets wounded injured
victim victims coffin funeral prison sexy cocktail cocktails vagina penis bikini anus mortar mortars missile
missiles gunship gunships torpedo fired attack attacks sperm drown drowned drowning insane
""".split())


def load(glove_path, english):
    """GloVe's top VOCAB_SIZE lines that are real words, in frequency order, with unit vectors."""
    words, vecs = [], []
    with gzip.open(glove_path, "rt", encoding="utf8") as f:
        first = f.readline().split()
        if len(first) != 2:  # no header line
            f.seek(0)
        for i, line in enumerate(f):
            if i >= VOCAB_SIZE:
                break
            w, rest = line.split(" ", 1)
            if not re.fullmatch(r"[a-z]{1,20}", w) or w not in english or w in BLOCKED:
                continue
            words.append(w)
            vecs.append(np.asarray(rest.split(" "), dtype=np.float32))
    m = np.vstack(vecs)
    m /= np.linalg.norm(m, axis=1, keepdims=True)
    return words, m


def plurals(t):
    out = {t + "s"}
    if re.search(r"(s|x|z|ch|sh|o)$", t):
        out.add(t + "es")
    if t.endswith("y") and t[-2:-1] not in "aeiou":
        out.add(t[:-1] + "ies")
    if t.endswith("f"):
        out.add(t[:-1] + "ves")
    if t.endswith("fe"):
        out.add(t[:-2] + "ves")
    # And the other way, for a target that is itself a plural (fireworks, headphones).
    if t.endswith("s") and len(t) > 3:
        out.add(t[:-1])
    irregular = {"mouse": "mice", "tooth": "teeth", "foot": "feet", "goose": "geese", "child": "children", "man": "men", "woman": "women"}
    if t in irregular:
        out.add(irregular[t])
    return out


def verb_forms(t):
    out = {t + "ed", t + "ing", t + "d"}
    if t.endswith("e"):
        out |= {t[:-1] + "ing", t[:-1] + "ed"}
    if len(t) >= 3 and t[-1] not in "aeiouwxy" and t[-2] in "aeiou" and t[-3] not in "aeiou":
        out |= {t + t[-1] + "ing", t + t[-1] + "ed"}
    if t.endswith("y"):
        out.add(t[:-1] + "ied")
    irregular = {
        "run": "ran", "swim": "swam swum", "fly": "flew flown flies", "sing": "sang sung", "eat": "ate eaten", "drink": "drank drunk",
        "draw": "drew drawn", "write": "wrote written", "throw": "threw thrown", "catch": "caught", "build": "built",
        "dig": "dug", "grow": "grew grown", "hide": "hid hidden", "teach": "taught", "win": "won", "sleep": "slept",
        "dream": "dreamt", "fight": "fought", "freeze": "froze frozen", "cry": "cries", "fix": "fixes",
        "wash": "washes",
    }
    out |= set(irregular.get(t, "").split())
    return out


def adjective_forms(t):
    base = t[:-1] + "i" if t.endswith("y") else t[:-1] if t.endswith("e") else t
    out = {base + "er", base + "est"}
    if len(t) >= 3 and t[-1] not in "aeiouwxy" and t[-2] in "aeiou" and t[-3] not in "aeiou":
        out |= {t + t[-1] + "er", t + t[-1] + "est"}
    return out


def built_on(w, t):
    """w is t plus a common ending, or the other way round (paint/painter, sun/sunny, star/starry)."""
    a, b = (w, t) if len(w) <= len(t) else (t, w)
    if not b.startswith(a[:-1]) or len(a) < 3:
        return False
    for suf in DERIVED:
        for base in (a, a + a[-1], a[:-1]):  # sun -> sunny, bake -> baker/baking
            if b == base + suf:
                return True
    return False


def singular(w):
    """Same rough rule as singular() in lib/text.ts."""
    if len(w) <= 3:
        return w
    if w.endswith("ies"):
        return w[:-3] + "y"
    if re.search(r"(ches|shes|xes|sses|zes)$", w):
        return w[:-2]
    if w.endswith("s") and not w.endswith(("ss", "us", "is")):
        return w[:-1]
    return w


def reveal_top(near, n=10):
    """The closest words to show the room, with their ranks: no hidden words, and no plural of a word already shown."""
    out, seen = [], set()
    for rank, w in enumerate(near, 1):
        if w in HIDDEN or singular(w) in seen:
            continue
        seen.add(singular(w))
        out.append([w, rank])
        if len(out) == n:
            break
    return out


def safe_clue(w, target, blocked):
    """A related word we can show: everyday length, not the secret, not built on it, not a reveal-hidden word."""
    if len(w) < 4 or w == target or w in blocked or w in HIDDEN or w in GENERIC:
        return False
    if target in w or w in target:
        return False
    return True


def pick_clue(near, ranks, target, blocked, freq, skip=(), everyday=(), allow_filler=False):
    """A safe word in the rank band, or None. `skip` keeps the hint different from the starter."""
    lo, hi = ranks
    skip = set(skip)
    everyday = set(everyday)
    cands = []
    for rank in range(lo, hi + 1):
        if rank > len(near):
            break
        w = near[rank - 1]
        if w in skip or not safe_clue(w, target, blocked):
            continue
        f = freq.get(w, 10**9)
        if not allow_filler and f < FILLER_CUTOFF:
            continue
        # Prefer other secrets in the same category, then common words, then closer ranks.
        cands.append((0 if w in everyday else 1, 0 if f < COMMON_CUTOFF else 1, rank, f, w))
    if not cands:
        return None if allow_filler else pick_clue(near, ranks, target, blocked, freq, skip, everyday, True)
    cands.sort()
    return cands[0][4]


def add_clues(item, freq, everyday=()):
    near = item["near"].split() if isinstance(item["near"], str) else item["near"]
    blocked = set(item.get("hits") or []) | set(item.get("forms") or [])
    target = item["target"]
    starter = pick_clue(near, STARTER_RANKS, target, blocked, freq, everyday=everyday)
    hint = pick_clue(near, HINT_RANKS, target, blocked, freq, skip=(starter,) if starter else (), everyday=everyday)
    item["letters"] = len(target)
    if starter:
        item["starter"] = starter
    else:
        item.pop("starter", None)
    if hint:
        item["hint"] = hint
    else:
        item.pop("hint", None)
    return item


def build_target(t, category, words, vecs, index, cand_mask, everyday=()):
    sims = vecs @ vecs[index[t]]
    verb = category.startswith("An action")
    adjective = category.startswith("A describing")
    # Forms that count as guessing the target: plurals always; verb and adjective forms for those categories.
    exact_hits = plurals(t)
    if verb:
        exact_hits |= verb_forms(t) | {t + "s", t + "es"}
    if adjective:
        exact_hits |= adjective_forms(t)
    other_forms = verb_forms(t) | adjective_forms(t)
    hits, forms, near = [], [], []
    for i in np.argsort(-sims):
        w = words[i]
        if w == t:
            continue
        if w in exact_hits:
            hits.append(w)
            continue
        # A word built on the target (painter for paint) is left out of the ranking when it's close in meaning;
        # further off it's an unrelated word that happens to share letters (bearing for bear), so it ranks as usual.
        if (w in other_forms or built_on(w, t)) and sims[i] >= FORM_SIM:
            forms.append(w)
            continue
        if cand_mask[i] and len(near) < TOP_K:
            near.append(w)
        elif len(near) >= TOP_K and sims[i] < FORM_SIM:
            break
    # Hit forms further off than the scan went (rare) still count.
    hits += [w for w in exact_hits if w in index and w not in hits and w != t]
    top = reveal_top(near)
    item = {
        "id": t,
        "target": t,
        "category": category,
        "near": " ".join(near),
        "top": top,
        "hits": sorted(hits),
        "forms": sorted(forms),
    }
    freq = {w: i for i, w in enumerate(words)}
    return add_clues(item, freq, everyday)


def load_targets():
    targets = []
    seen = set()
    category = None
    for line in open(os.path.join(ROOT, "data", "hotcold-targets.txt")):
        if line.startswith("## "):
            category = line[3:].strip()
            continue
        t = line.split("#", 1)[0].strip().lower()
        if not t:
            continue
        if not category:
            raise SystemExit(f"target {t!r} comes before any '## Category' line")
        if not re.fullmatch(r"[a-z]+", t):
            raise SystemExit(f"target {t!r} must be one plain word")
        if t in BLOCKED:
            raise SystemExit(f"target {t!r} is blocked")
        if t in seen:
            print(f"(skipping repeated target {t})", file=sys.stderr)
            continue
        seen.add(t)
        targets.append((t, category))
    return targets


def write_pack(items, target_count, word_count):
    out = os.path.join(ROOT, "data", "packs", "hotcold.json")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, "w") as f:
        f.write("[\n")
        f.write(",\n".join(json.dumps(it, separators=(",", ":")) for it in items))
        f.write("\n]\n")
    print(f"{target_count} targets, {word_count} accepted words, {os.path.getsize(out) / 1e6:.1f} MB -> {out}")


def refresh_clues(show):
    """Rebuild letters/starter/hint (and categories) from the current pack and targets file, without GloVe."""
    path = os.path.join(ROOT, "data", "packs", "hotcold.json")
    pack = json.load(open(path))
    vocab = next(p["words"] for p in pack if p["id"] == "_vocab").split()
    freq = {w: i for i, w in enumerate(vocab)}
    by_id = {p["id"]: p for p in pack if p["id"] != "_vocab"}
    items = [next(p for p in pack if p["id"] == "_vocab")]
    missing = []
    targets = load_targets()
    by_category = {}
    for t, category in targets:
        by_category.setdefault(category, set()).add(t)
    for t, category in targets:
        item = by_id.get(t)
        if not item:
            missing.append(t)
            continue
        item["category"] = category
        add_clues(item, freq, by_category.get(category, ()))
        items.append(item)
        if show:
            print(f"{t:>14}: starter {item.get('starter', '-'):<14} hint {item.get('hint', '-'):<14}  | {item['near'].split()[:show]}")
    if missing:
        raise SystemExit(f"targets missing from the pack (rebuild with GloVe): {missing}")
    write_pack(items, len(items) - 1, len(vocab))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--glove")
    ap.add_argument("--words")
    ap.add_argument("--refresh-clues", action="store_true", help="add letters/starter/hint to the current pack")
    ap.add_argument("--show", type=int, default=12, help="neighbours to print per target, for checking by eye")
    args = ap.parse_args()
    if args.refresh_clues:
        refresh_clues(args.show)
        return
    if not args.glove or not args.words:
        raise SystemExit("need --glove and --words, or --refresh-clues")
    english = set(json.load(open(args.words)))
    words, vecs = load(args.glove, english)
    index = {w: i for i, w in enumerate(words)}
    # Near-list candidates: real words of 3+ letters that aren't function words (ox and tv aside, 1-2 letter
    # words are mostly abbreviations). They can all still be guessed; they're just never ranked.
    cand_mask = np.array([len(w) >= 3 and w not in STOPWORDS for w in words])

    targets = load_targets()

    missing = [t for t, _ in targets if t not in index]
    if missing:
        raise SystemExit(f"targets not in the vocabulary: {missing}")
    items = [{"id": "_vocab", "words": " ".join(words)}]
    by_category = {}
    for t, category in targets:
        by_category.setdefault(category, set()).add(t)
    for t, category in targets:
        item = build_target(t, category, words, vecs, index, cand_mask, by_category.get(category, ()))
        items.append(item)
        if args.show:
            near = item["near"].split()[: args.show]
            print(f"{t:>14}: {' '.join(near)}  | starter {item.get('starter', '-')} hint {item.get('hint', '-')} hits {item['hits']} forms {item['forms']}")

    write_pack(items, len(targets), len(words))


if __name__ == "__main__":
    main()
