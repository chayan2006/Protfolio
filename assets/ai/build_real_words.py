"""
Build the "real_words" list in knowledge.json.

The bot fixes typos by snapping unknown words to the closest word it knows
("skils" -> "skills"). That must not happen to real English words
("price" must not become "prize"). This script finds every dictionary word
that the bot *could* snap to its vocabulary and stores it, so the bot leaves
those words alone.

Run it again after changing keywords in knowledge.json:
    python3 assets/ai/build_real_words.py
It needs a word list such as /usr/share/dict/words (macOS / Linux).
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bot  # noqa: E402


def deletes(word, depth):
    out = {word}
    frontier = {word}
    for _ in range(depth):
        nxt = set()
        for w in frontier:
            for i in range(len(w)):
                nxt.add(w[:i] + w[i + 1:])
        out |= nxt
        frontier = nxt
    return out


def main():
    kpath = os.path.join(HERE, "knowledge.json")
    data = json.load(open(kpath, encoding="utf-8"))
    data["real_words"] = ""
    vocab = bot.Bot(data).vocab
    index = {}
    for v in vocab:
        for d in deletes(v, 2):
            index.setdefault(d, set()).add(v)
    dict_path = sys.argv[1] if len(sys.argv) > 1 else "/usr/share/dict/words"
    real = set()
    for line in open(dict_path, encoding="utf-8", errors="ignore"):
        w = line.strip()
        if len(w) < 4 or not w.isalpha() or not w.islower() or w in vocab:
            continue
        limit = 1 if len(w) <= 5 else 2
        cands = set()
        for d in deletes(w, limit):
            cands |= index.get(d, set())
        for v in cands:
            if v[0] != w[0] and len(w) < 6:
                continue
            if bot.edit_distance(w, v, limit) <= limit:
                real.add(w)
                break
    data["real_words"] = " ".join(sorted(real))  # one string keeps the file small
    with open(kpath, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write("\n")
    print("real_words:", len(real))


if __name__ == "__main__":
    main()
