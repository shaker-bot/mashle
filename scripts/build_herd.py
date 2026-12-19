#!/usr/bin/env python3
"""Builds data/packs/herd.json from the friendlier source file data/packs/herd.txt.

Source format, one prompt per line:
    prompt | likely answers | alias groups | strip words
  - likely answers: 1 to 3, comma separated, most likely first
  - alias groups (optional): groups separated by ";", spellings inside a group by "/"; first spelling is the main one
  - strip words (optional): comma separated words dropped from the end of an answer ("oak tree" -> "oak")
Lines starting with "@common |" hold alias groups that apply to every prompt (stored as the "_common" row).
Blank lines and lines starting with "#" are ignored.

Usage: python3 scripts/build_herd.py
"""
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "data" / "packs" / "herd.txt"
OUT = ROOT / "data" / "packs" / "herd.json"


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s)
    s = "".join(c for c in s if not unicodedata.combining(c)).lower().replace("&", " and ").replace("'", "").replace("\u2019", "")
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    return re.sub(r"^(the|a|an) ", "", s)


def slug(prompt: str) -> str:
    s = norm(prompt.replace("___", " blank "))
    for _ in range(3):
        s = re.sub(r"^(name|something|a|an|the) ", "", s)
    words = s.split()[:7]
    return "-".join(words)[:48].strip("-")


def groups(field: str) -> list[list[str]]:
    out = []
    for g in field.split(";"):
        names = [n.strip() for n in g.split("/") if n.strip()]
        if names:
            out.append(names)
    return out


def main() -> int:
    items: list[dict] = []
    common: list[list[str]] = []
    errors: list[str] = []
    seen_ids: set[str] = set()
    seen_prompts: set[str] = set()
    for n, line in enumerate(SRC.read_text(encoding="utf8").splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = [p.strip() for p in line.split("|")]
        if parts[0] == "@common":
            common.extend(groups(parts[1] if len(parts) > 1 else ""))
            continue
        if len(parts) < 2 or len(parts) > 4:
            errors.append(f"line {n}: expected 2 to 4 fields")
            continue
        prompt, likely = parts[0], [x.strip() for x in parts[1].split(",") if x.strip()]
        alias = groups(parts[2]) if len(parts) > 2 else []
        strip = [x.strip() for x in parts[3].split(",") if x.strip()] if len(parts) > 3 else []
        if not 1 <= len(likely) <= 3:
            errors.append(f"line {n}: needs 1 to 3 likely answers")
        if norm(prompt) in seen_prompts:
            errors.append(f"line {n}: duplicate prompt")
        seen_prompts.add(norm(prompt))
        spellings: dict[str, int] = {}
        for gi, g in enumerate(alias):
            for s in g:
                k = norm(s).replace(" ", "")
                if k in spellings and spellings[k] != gi:
                    errors.append(f"line {n}: '{s}' is in two alias groups")
                spellings[k] = gi
        base = slug(prompt) or f"p{n}"
        id_ = base
        i = 2
        while id_ in seen_ids:
            id_ = f"{base}-{i}"
            i += 1
        seen_ids.add(id_)
        item = {"id": id_, "prompt": prompt, "expected": likely, "aliases": alias}
        if strip:
            item["strip"] = strip
        items.append(item)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    out = [{"id": "_common", "aliases": common}] + items
    # One item per line keeps diffs readable.
    OUT.write_text("[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in out) + "\n]\n", encoding="utf8")
    print(f"herd: {len(items)} prompts, {len(common)} shared alias groups -> {OUT.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
