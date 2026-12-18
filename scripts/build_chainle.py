"""
Scores every Chainle puzzle ahead of time, so the game needs no word vectors at runtime.

Inputs:
  data/chainle-puzzles.json   the puzzles: [{"id", "clues": [..1 to 3 words..], "links": [..hand-picked answers..],
                              "not": [..optional words that never score..]}]
  GloVe 300d vectors          glove-wiki-gigaword-300 (gensim-data release on GitHub), plain text, gzipped
  An English word list        JSON array (the an-array-of-english-words npm package), to pick a plain-word best link

Output:
  data/chainle.json           each puzzle with its best link and up to TOP_K scored answers (0 to 1000)

Word vectors alone pick odd "best" links (salt + sugar + sand -> "flour"), so each puzzle can list hand-picked
"links": the first is the shown best and scores 1000, the rest score at least LINK_FLOOR. Words that only the
vectors found are capped at VECTOR_CAP, so a hand-picked link always beats them.

Usage:
  python3 scripts/build_chainle.py --glove glove300.gz --words words.json
"""
import argparse
import gzip
import json
import os
import re

import numpy as np

VOCAB_SIZE = 60000  # most frequent GloVe words to consider
TOP_K = 1500  # scored answers kept per puzzle; anything further away scores 0
LINK_FLOOR = 900  # least a hand-picked link (after the first) scores
VECTOR_CAP = 800  # most a word scores when only the vectors found it, in puzzles that have hand-picked links
BALANCE = 0.3  # how much a lopsided link (close to one clue, far from another) is marked down
CURVE = 0.8  # below 1 bends the curve up, so good-but-not-best links still score well

# Function words connect to everything in vector space, so they never count as links.
STOPWORDS = set("""
a about above after again against all almost also although always am among an and another any anyone anything are
around as at away back be became because become been before being below between both but by can cannot could did do
does doing done down during each either else enough even ever every few for from further get gets getting go goes
going gone got had has have having he her here hers herself him himself his how however i if in into is it its itself
just least less let like made make many may me might more most much must my myself near neither never no nor not
now of off often on once one only onto or other others otherwise our ours ourselves out over own per perhaps please
quite rather really said same say says see seem seemed seems several shall she should since so some something
somewhat soon still such than that the their theirs them themselves then there therefore these they this those though
through thus to together too toward towards under unless until up upon us very via was way we well were what whatever
when whenever where whether which while who whoever whole whom whose why will with within without would yet you your
yours yourself yourselves first second third last next new old another same given latter former several various
""".split())
# Words that never score or show, whatever the vectors say, to keep the game family-friendly.
BLOCKED = set("""
penis vagina sex sexual sexy porn porno nude naked rape raped rapist cocaine heroin meth marijuana drunk
whore slut bitch bastard damn hell crap shit fuck nazi nazis hitler suicide murder murdered genocide terrorist
terrorists terrorism bomb bombs bombing gun guns rifle pistol kill killed killing kills breast breasts butt
""".split())
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def load_vectors(glove_path, words_path):
    cache = glove_path + f".vocab{VOCAB_SIZE}.v2.npz"
    if os.path.exists(cache):
        z = np.load(cache, allow_pickle=False)
        return list(z["words"]), z["vecs"]
    words, vecs = [], []
    with gzip.open(glove_path, "rt", encoding="utf8") as f:
        first = f.readline().split()
        if len(first) != 2:  # no header line
            f.seek(0)
        for i, line in enumerate(f):
            if i >= VOCAB_SIZE * 2 or len(words) >= VOCAB_SIZE:
                break
            parts = line.rstrip().split(" ")
            w = parts[0]
            if not re.fullmatch(r"[a-z]{3,15}", w) or w in STOPWORDS:
                continue
            words.append(w)
            vecs.append(np.asarray(parts[1:], dtype=np.float32))
    m = np.vstack(vecs)
    m /= np.linalg.norm(m, axis=1, keepdims=True)
    np.savez(cache, words=np.array(words), vecs=m)
    return words, m


def stem(w):
    for suf in ("ings", "ing", "ies", "es", "s", "ed", "er", "ers", "y"):
        if len(w) - len(suf) >= 3 and w.endswith(suf):
            return w[: -len(suf)]
    return w


def is_form_of(w, clue):
    """True for the clue itself, its inflections, and words built on it (pizza/pizzas/pizzeria)."""
    if w == clue or stem(w) == stem(clue):
        return True
    a, b = (w, clue) if len(w) <= len(clue) else (clue, w)
    return len(a) >= 4 and b.startswith(a)


def combine(sims):
    """Chainle-style: two clues must both connect; with three, the weakest link gets a boost."""
    s = np.sort(np.clip(sims, 0, None), axis=0)  # ascending per word
    if s.shape[0] == 1:
        return s[0]
    # A word close to one clue but far from another (salt + sugar + sand -> "flour") loses some ground.
    balance = (s[0] / np.maximum(s[-1], 1e-6)) ** BALANCE
    if s.shape[0] == 2:
        # Geometric mean, so a word that misses one clue entirely gets nothing.
        return np.sqrt(s[0] * s[1]) * balance
    # Three clues: geometric mean of the two strongest, nudged by the weakest.
    top2 = np.sqrt(s[1] * s[2])
    return (0.55 * top2 + 0.45 * np.sqrt(s[0] * top2)) * balance


def clean_links(p):
    """The puzzle's hand-picked links, minus repeats and clue forms (which the game never scores)."""
    clues = [c.lower() for c in p["clues"]]
    out = []
    for w in p.get("links", []):
        w = w.lower()
        if not re.fullmatch(r"[a-z]+", w):
            raise SystemExit(f"{p['id']}: link {w!r} must be one plain word")
        if w in out or w in BLOCKED or any(is_form_of(w, c) for c in clues):
            continue
        out.append(w)
    return out


def score_puzzle(p, words, vecs, index, english):
    clues = [c.lower() for c in p["clues"]]
    missing = [c for c in clues if c not in index]
    if missing:
        raise SystemExit(f"{p['id']}: clue words not in vocabulary: {missing}")
    sims = np.vstack([vecs @ vecs[index[c]] for c in clues])
    combined = combine(sims)
    order = np.argsort(-combined)
    not_links = {w.lower() for w in p.get("not", [])}
    picked = []
    for i in order:
        w = words[i]
        if w in BLOCKED or w in not_links or any(is_form_of(w, c) for c in clues):
            continue
        picked.append((w, float(combined[i])))
        if len(picked) >= TOP_K:
            break
    links = clean_links(p)
    top = picked[0][1]
    edge = picked[-1][1]
    cap = VECTOR_CAP if links else 1000
    answers = {}
    for w, c in picked:
        x = (c - edge) / (top - edge)
        pts = int(round(cap * min(1.0, max(0.0, x)) ** CURVE))
        if pts > 0:
            answers[w] = pts
    if links:
        best_word = links[0]
        for w in links[1:]:
            answers[w] = max(answers.get(w, 0), LINK_FLOOR)
        answers[best_word] = 1000
    else:
        # The shown "best link" is the top dictionary word, so it is never a name or an oddity.
        best_word = next(w for w, _ in picked if w in english)
        answers[best_word] = 1000
    answers = dict(sorted(answers.items(), key=lambda kv: -kv[1]))
    return {
        "id": p["id"],
        "clues": p["clues"],
        "best": best_word,
        "answers": answers,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--glove", required=True)
    ap.add_argument("--words", required=True)
    args = ap.parse_args()
    words, vecs = load_vectors(args.glove, args.words)
    index = {w: i for i, w in enumerate(words)}
    english = set(json.load(open(args.words)))
    puzzles = json.load(open(os.path.join(ROOT, "data", "chainle-puzzles.json")))
    ids = [p["id"] for p in puzzles]
    if len(ids) != len(set(ids)):
        raise SystemExit("duplicate puzzle ids")
    out = [score_puzzle(p, words, vecs, index, english) for p in puzzles]
    with open(os.path.join(ROOT, "data", "chainle.json"), "w") as f:
        json.dump(out, f, separators=(",", ":"))
        f.write("\n")
    for o in out[:50]:
        top = sorted(o["answers"].items(), key=lambda kv: -kv[1])[:6]
        print(" + ".join(o["clues"]), f"[best {o['best']}] ->", ", ".join(f"{w} {s}" for w, s in top))
    print(f"{len(out)} puzzles written")


if __name__ == "__main__":
    main()
