"""Memuat artifact model teks (JSON) dan menjalankan prediksi.

Artifact berisi: label kelas, kosakata TF-IDF, bobot regresi logistik, dan metrik
hasil evaluasi. Tidak ada ketergantungan ke scikit-learn saat serving.
"""

from __future__ import annotations

import json
import logging
from pathlib import Path
from typing import Any

from . import linear, vectorizer

log = logging.getLogger("ml.registry")

MODELS_DIR = Path(__file__).resolve().parents[2] / "models"


class TextClassifier:
    """Klasifikasi teks TF-IDF + regresi logistik dari artifact JSON."""

    def __init__(self, payload: dict[str, Any], name: str):
        self.name = name
        self.labels: list[str] = payload["labels"]
        self.vocab: dict[str, int] = payload["vocab"]
        self.idf: list[float] = payload["idf"]
        self.coef: list[list[float]] = payload["coef"]
        self.intercept: list[float] = payload["intercept"]
        self.ngram_max: int = payload.get("ngram_max", 2)
        self.sublinear: bool = payload.get("sublinear", True)
        self.metrics: dict[str, Any] = payload.get("metrics", {})
        self.trained_at: str | None = payload.get("trained_at")

    @property
    def version(self) -> str:
        return f"{self.name}@{self.trained_at or 'unknown'}"

    def predict(self, text: str) -> tuple[str, float]:
        vec = vectorizer.vectorize(text, self.vocab, self.idf, ngram_max=self.ngram_max, sublinear=self.sublinear)
        return linear.predict(vec, self.coef, self.intercept, self.labels)

    def predict_proba(self, text: str) -> dict[str, float]:
        vec = vectorizer.vectorize(text, self.vocab, self.idf, ngram_max=self.ngram_max, sublinear=self.sublinear)
        probs = linear.predict_proba(vec, self.coef, self.intercept)
        return dict(zip(self.labels, probs))


_cache: dict[str, TextClassifier | None] = {}


def load(name: str) -> TextClassifier | None:
    """Muat `models/<name>.json`. Kembalikan None bila artifact belum ada."""
    if name in _cache:
        return _cache[name]
    path = MODELS_DIR / f"{name}.json"
    if not path.exists():
        log.warning("artifact %s tidak ditemukan (%s) — memakai fallback", name, path)
        _cache[name] = None
        return None
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
        model = TextClassifier(payload, name)
        log.info("model %s dimuat: %d kelas, %d fitur", name, len(model.labels), len(model.vocab))
        _cache[name] = model
        return model
    except Exception as exc:  # noqa: BLE001
        log.error("gagal memuat %s: %s", name, exc)
        _cache[name] = None
        return None


def available() -> dict[str, bool]:
    return {name: (MODELS_DIR / f"{name}.json").exists() for name in ("intent", "sentiment")}
