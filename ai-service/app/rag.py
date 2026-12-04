"""Retriever RAG: embedding + pencarian vektor (FAISS, fallback numpy).

Alur:
  pertanyaan -> embedding (gemini/local) -> cari top-k chunk di index
             -> chunk dimasukkan ke prompt sebagai konteks -> Gemini menyusun jawaban

Skor pencarian = cosine similarity + boost leksikal dari judul/tag chunk.
Boost ini penting karena embedding `local` berbasis hashing: tanpa boost, kata kunci
khas ("offline", "hpp", "instagram") kadang kalah oleh chunk yang panjang.
Fungsi `rank()` dipakai bersama oleh serving dan skrip evaluasi, sehingga angka
hit@1/hit@3 di laporan benar-benar menggambarkan perilaku saat serving.

Index dibangun oleh `training/build_kb_index.py` dan disimpan di `models/`:
  kb_vectors_<provider>.npy   matriks vektor ternormalisasi
  kb_<provider>.faiss         index FAISS (opsional)
  kb_meta_<provider>.json     daftar chunk + metadata
"""

from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass
from pathlib import Path

from . import embedding

log = logging.getLogger("rag")

MODELS = Path(__file__).resolve().parents[1] / "models"
TOP_K_DEFAULT = 3
LEXICAL_WEIGHT = 0.30
MIN_RELEVANT_SCORE = 0.20

TOKEN_RE = re.compile(r"(?u)\b\w\w+\b")
STOP = frozenset(
    "apa itu yang di dan atau untuk dengan dari ke pada saya aku kamu kita berapa mana bagaimana apakah "
    "ada adalah akan bisa tidak gak nya sih dong ya kak mau ingin tolong kah lah pun juga saja sudah "
    "belum masih kalau jika saat ketika oleh dalam atas sebagai".split()
)


def _terms(text: str) -> set[str]:
    return {t for t in TOKEN_RE.findall(text.lower()) if t not in STOP}


def _lexical_boost(query_terms: set[str], title: str, tags: list[str], text: str) -> float:
    """Fraksi kata kunci query yang muncul di judul/tag (bobot penuh) atau teks (setengah)."""
    if not query_terms:
        return 0.0
    title_tags = _terms(title) | {t.lower() for t in tags}
    body = _terms(text)
    hit = 0.0
    for term in query_terms:
        if term in title_tags:
            hit += 1.0
        elif term in body:
            hit += 0.5
    return hit / len(query_terms)


def rank(
    query: str,
    meta: dict,
    vectors,
    *,
    provider: str | None = None,
    top_k: int = TOP_K_DEFAULT,
    faiss_index=None,
) -> list[tuple[int, float]]:
    """Kembalikan [(index_chunk, skor)] terurut menurun."""
    import numpy as np

    q = np.asarray(embedding.embed_one(query, which=provider), dtype=np.float32)
    q = q / max(float(np.linalg.norm(q)), 1e-12)

    if faiss_index is not None:
        k = min(top_k * 3, len(meta["ids"]))
        sims, idxs = faiss_index.search(q.reshape(1, -1), k)
        base = {int(i): float(s) for i, s in zip(idxs[0], sims[0]) if i >= 0}
    else:
        sims = vectors @ q
        order = np.argsort(-sims)[: min(top_k * 3, len(sims))]
        base = {int(i): float(sims[i]) for i in order}

    q_terms = _terms(query)
    scored = []
    for i, sim in base.items():
        boost = _lexical_boost(
            q_terms,
            meta["titles"][i],
            meta["tags"][i] if i < len(meta.get("tags", [])) else [],
            meta["texts"][i],
        )
        scored.append((i, sim + LEXICAL_WEIGHT * boost))
    scored.sort(key=lambda p: -p[1])
    return scored[:top_k]


@dataclass
class Chunk:
    id: str
    title: str
    text: str
    tags: list[str]
    score: float


class Retriever:
    def __init__(self) -> None:
        self.provider: str | None = None
        self.vectors = None  # np.ndarray
        self.meta: dict | None = None
        self._faiss_index = None
        self.loaded = False

    # ---------- loading ----------
    def _candidate_providers(self) -> list[str]:
        cur = embedding.provider()
        order = [cur]
        if cur != "local":
            order.append("local")
        return order

    def load(self) -> bool:
        if self.loaded:
            return self.meta is not None
        self.loaded = True

        for prov in self._candidate_providers():
            meta_path = MODELS / f"kb_meta_{prov}.json"
            vec_path = MODELS / f"kb_vectors_{prov}.npy"
            if not meta_path.exists() or not vec_path.exists():
                continue
            try:
                import numpy as np

                self.meta = json.loads(meta_path.read_text(encoding="utf-8"))
                self.vectors = np.load(vec_path)
                self.provider = prov
                self._load_faiss(prov)
                log.info(
                    "index RAG dimuat: %d chunk, provider=%s, faiss=%s",
                    len(self.meta["ids"]), prov, self._faiss_index is not None,
                )
                return True
            except Exception as exc:  # noqa: BLE001
                log.error("gagal memuat index %s: %s", prov, exc)
        log.warning("index RAG tidak tersedia; pencarian pengetahuan dinonaktifkan")
        return False

    def _load_faiss(self, prov: str) -> None:
        path = MODELS / f"kb_{prov}.faiss"
        if not path.exists():
            return
        try:
            import faiss  # type: ignore

            self._faiss_index = faiss.read_index(str(path))
        except Exception:  # noqa: BLE001
            self._faiss_index = None

    # ---------- query ----------
    def search(self, query: str, top_k: int = TOP_K_DEFAULT) -> list[Chunk]:
        if not self.load() or not self.meta or self.vectors is None:
            return []
        pairs = rank(
            query, self.meta, self.vectors, provider=self.provider,
            top_k=top_k, faiss_index=self._faiss_index,
        )
        return [
            Chunk(
                id=self.meta["ids"][i],
                title=self.meta["titles"][i],
                text=self.meta["texts"][i],
                tags=self.meta["tags"][i] if i < len(self.meta.get("tags", [])) else [],
                score=round(s, 4),
            )
            for i, s in pairs
        ]

    def best_relevant(self, query: str, top_k: int = TOP_K_DEFAULT) -> list[Chunk]:
        """Seperti `search`, tapi membuang hasil yang skornya di bawah ambang."""
        return [c for c in self.search(query, top_k) if c.score >= MIN_RELEVANT_SCORE]

    # ---------- prompt ----------
    @staticmethod
    def as_context(chunks: list[Chunk]) -> str:
        if not chunks:
            return ""
        lines = ["PENGETAHUAN USAHA (gunakan hanya ini untuk fakta operasional):"]
        for c in chunks:
            lines.append(f"- [{c.id}] {c.title}: {c.text}")
        return "\n".join(lines)

    def stats(self) -> dict:
        if not self.load() or not self.meta:
            return {"available": False}
        return {
            "available": True,
            "provider": self.provider,
            "dim": self.meta.get("dim"),
            "chunks": self.meta.get("count"),
            "kb_version": self.meta.get("kb_version"),
            "built_at": self.meta.get("built_at"),
            "index": "faiss" if self._faiss_index is not None else "numpy",
        }


retriever = Retriever()
