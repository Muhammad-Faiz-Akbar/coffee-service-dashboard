"""Vectorizer TF-IDF portabel (tanpa scikit-learn/scipy saat serving).

Dipakai di dua tempat dengan kode yang SAMA:
  - `training/train_*.py`  -> melatih model, mengekspor kosakata + idf
  - `app/ml/registry.py`   -> memuat kosakata + idf dari artifact JSON

Karena jalur hitungnya identik, tidak ada risiko pergeseran (train/serve skew)
seperti kalau training memakai `TfidfVectorizer` sklearn lalu serving menulis ulang.

Rumus mengikuti konvensi umum TF-IDF:
  tf(t,d)   = 1 + log(count)   bila sublinear, selain itu count
  idf(t)    = ln((1 + n) / (1 + df)) + 1        (smooth)
  vektor    = normalisasi L2 dari tf * idf
"""

from __future__ import annotations

import math
import re
from collections import Counter

# Token: minimal 2 karakter alfanumerik, sama seperti pola default sklearn.
TOKEN_RE = re.compile(r"(?u)\b\w\w+\b")


def tokenize(text: str) -> list[str]:
    return TOKEN_RE.findall(text.lower())


def ngrams(tokens: list[str], n: int) -> list[str]:
    if n == 1:
        return list(tokens)
    return [" ".join(tokens[i : i + n]) for i in range(len(tokens) - n + 1)]


def features(text: str, ngram_max: int = 2) -> list[str]:
    """Daftar fitur (unigram + bigram) untuk satu dokumen."""
    toks = tokenize(text)
    out: list[str] = []
    for n in range(1, ngram_max + 1):
        out.extend(ngrams(toks, n))
    return out


def build_vocab(docs: list[str], *, min_df: int = 1, max_features: int | None = None, ngram_max: int = 2) -> dict[str, int]:
    df: Counter[str] = Counter()
    for doc in docs:
        df.update(set(features(doc, ngram_max)))
    items = [(term, count) for term, count in df.items() if count >= min_df]
    # urutkan: dokumen terbanyak dulu, lalu alfabetis -> deterministik
    items.sort(key=lambda kv: (-kv[1], kv[0]))
    if max_features:
        items = items[:max_features]
    vocab = {term: i for i, (term, _) in enumerate(sorted(items, key=lambda kv: kv[0]))}
    return vocab


def build_idf(docs: list[str], vocab: dict[str, int], ngram_max: int = 2) -> list[float]:
    n = len(docs)
    df = [0] * len(vocab)
    for doc in docs:
        seen = {vocab[f] for f in features(doc, ngram_max) if f in vocab}
        for idx in seen:
            df[idx] += 1
    return [math.log((1 + n) / (1 + d)) + 1.0 for d in df]


def vectorize(text: str, vocab: dict[str, int], idf: list[float], *, ngram_max: int = 2, sublinear: bool = True) -> list[float]:
    """Vektor TF-IDF ternormalisasi L2 (panjang = len(vocab))."""
    counts: Counter[int] = Counter()
    for feat in features(text, ngram_max):
        idx = vocab.get(feat)
        if idx is not None:
            counts[idx] += 1
    vec = [0.0] * len(vocab)
    for idx, c in counts.items():
        tf = (1.0 + math.log(c)) if sublinear else float(c)
        vec[idx] = tf * idf[idx]
    norm = math.sqrt(sum(v * v for v in vec))
    if norm > 0:
        vec = [v / norm for v in vec]
    return vec


def vectorize_many(docs: list[str], vocab: dict[str, int], idf: list[float], *, ngram_max: int = 2, sublinear: bool = True) -> list[list[float]]:
    return [vectorize(d, vocab, idf, ngram_max=ngram_max, sublinear=sublinear) for d in docs]
