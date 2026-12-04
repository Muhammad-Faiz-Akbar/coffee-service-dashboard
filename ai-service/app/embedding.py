"""Model embedding untuk RAG.

Dua penyedia, dipilih lewat env `EMBEDDING_PROVIDER` (default `auto`):

  - `gemini` : `text-embedding-004` lewat Google Gen AI (768 dimensi).
               Butuh `GEMINI_API_KEY`. Dipakai otomatis kalau key tersedia.
  - `local`  : feature hashing TF-IDF 2048 dimensi (deterministik, offline).
               Jadi tulang punggung demo di free tier: index tetap bisa dibangun
               dan dicari tanpa jaringan maupun biaya.

Fitur `local` = unigram + bigram + char n-gram (3–4) dengan pembuangan stopword
Bahasa Indonesia. Kombinasi ini dipilih lewat eksperimen retrieval
(lihat `reports/rag_report.md`): hit@1 0,60 -> 0,90 dibanding unigram+bigram saja.

Vektor selalu dinormalisasi L2, sehingga kemiripan = dot product (cosine).
Penyedia disimpan di metadata index; saat query, penyedia harus sama dengan
penyedia yang dipakai saat membangun index.
"""

from __future__ import annotations

import hashlib
import math
import os
import re
from functools import lru_cache

DIM_LOCAL = 2048
DIM_GEMINI = 768
MODEL_GEMINI = "text-embedding-004"

TOKEN_RE = re.compile(r"(?u)\b\w\w+\b")

# Stopword ringan Bahasa Indonesia + kata tanya yang muncul di hampir semua query.
STOPWORDS = frozenset(
    "apa itu yang di dan atau untuk dengan dari ke pada saya aku kamu kita berapa mana bagaimana apakah "
    "ada adalah akan bisa tidak gak nya sih dong ya kak mau ingin tolong dong kah lah pun juga saja sudah "
    "belum masih kalau jika saat ketika oleh dalam atas sebagai".split()
)


def provider() -> str:
    """Penyedia yang dipakai sekarang."""
    choice = os.getenv("EMBEDDING_PROVIDER", "auto").strip().lower()
    if choice in ("local", "gemini"):
        return choice
    return "gemini" if os.getenv("GEMINI_API_KEY", "").strip() else "local"


def _features(text: str) -> list[str]:
    toks = [t for t in TOKEN_RE.findall(text.lower()) if t not in STOPWORDS]
    feats = list(toks)
    feats += [f"{toks[i]} {toks[i + 1]}" for i in range(len(toks) - 1)]
    for tok in toks:
        padded = f" {tok} "
        for n in (3, 4):
            feats += [padded[i : i + n] for i in range(len(padded) - n + 1)]
    return feats


def _hash_index(feature: str, dim: int) -> tuple[int, float]:
    digest = hashlib.md5(feature.encode("utf-8")).digest()
    idx = int.from_bytes(digest[:4], "big") % dim
    sign = 1.0 if digest[4] & 1 else -1.0
    return idx, sign


def embed_local(text: str, dim: int = DIM_LOCAL) -> list[float]:
    """Feature hashing TF-IDF: deterministik, tanpa kosakata, tanpa jaringan."""
    counts: dict[int, float] = {}
    for feat in _features(text):
        idx, sign = _hash_index(feat, dim)
        counts[idx] = counts.get(idx, 0.0) + sign
    vec = [0.0] * dim
    for idx, c in counts.items():
        if c:
            vec[idx] = (1.0 + math.log(abs(c))) * (1.0 if c > 0 else -1.0)
    norm = math.sqrt(sum(v * v for v in vec))
    return [v / norm for v in vec] if norm else vec


def embed_local_many(texts: list[str], dim: int = DIM_LOCAL) -> list[list[float]]:
    return [embed_local(t, dim) for t in texts]


@lru_cache(maxsize=1)
def _gemini_client():
    from google import genai
    from google.genai import types

    timeout_ms = int(os.getenv("GEMINI_TIMEOUT_MS", "12000"))
    return genai.Client(api_key=os.environ["GEMINI_API_KEY"], http_options=types.HttpOptions(timeout=timeout_ms))


def embed_gemini_many(texts: list[str], model: str = MODEL_GEMINI) -> list[list[float]]:
    client = _gemini_client()
    out: list[list[float]] = []
    # batch 20 agar aman terhadap batas request
    for i in range(0, len(texts), 20):
        batch = texts[i : i + 20]
        resp = client.models.embed_content(model=model, contents=batch)
        for emb in resp.embeddings:
            values = list(emb.values)
            norm = math.sqrt(sum(v * v for v in values))
            out.append([v / norm for v in values] if norm else values)
    return out


def embed_many(texts: list[str], *, which: str | None = None) -> list[list[float]]:
    which = which or provider()
    if which == "gemini":
        return embed_gemini_many(texts)
    return embed_local_many(texts)


def embed_one(text: str, *, which: str | None = None) -> list[float]:
    return embed_many([text], which=which)[0]


def dim_of(which: str) -> int:
    return DIM_GEMINI if which == "gemini" else DIM_LOCAL
