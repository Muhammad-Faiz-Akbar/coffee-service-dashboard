"""Analisis sentimen ulasan/keluhan pelanggan (2 kelas: positif & negatif).

Model: TF-IDF + regresi logistik yang dilatih di `training/train_text_models.py`
pada 98 ulasan (kelas hampir seimbang 1,04:1, ditangani dengan
`class_weight='balanced'`). Metrik holdout: lihat `reports/sentiment_report.md`.

Dipakai untuk:
  - menandai keluhan yang masuk lewat chat / WhatsApp,
  - memberi sinyal ke pemilik apakah sebuah pesan bernada negatif,
  - endpoint `POST /analyze-sentiment` yang bisa dicoba langsung di Swagger.

Bila artifact model belum ada, dipakai leksikon sederhana sebagai cadangan
supaya endpoint tidak pernah gagal.
"""

from __future__ import annotations

from .ml import registry

POSITIVE_WORDS = [
    "enak", "mantap", "ramah", "cepat", "puas", "suka", "bagus", "nyaman", "bersih", "murah", "worth",
    "terima kasih", "recommended", "konsisten", "segar", "lezat", "oke", "memuaskan", "favorit",
]
NEGATIVE_WORDS = [
    "lambat", "lama", "kecewa", "buruk", "kotor", "basi", "salah", "mahal", "error", "tidak ramah",
    "cuek", "hilang", "telat", "bocor", "tumpah", "hambar", "encer", "berisik", "rusak", "komplain",
    "mengecewakan", "parah", "jelek",
]


def analyze_lexicon(text: str) -> dict:
    t = text.lower()
    pos = sum(1 for w in POSITIVE_WORDS if w in t)
    neg = sum(1 for w in NEGATIVE_WORDS if w in t)
    if pos == neg == 0:
        label, conf = "negatif", 0.5
    elif pos > neg:
        label, conf = "positif", min(0.5 + 0.1 * (pos - neg), 0.9)
    else:
        label, conf = "negatif", min(0.5 + 0.1 * (neg - pos), 0.9)
    return {"label": label, "confidence": round(conf, 4), "probabilities": {}, "model": "lexicon", "is_fallback": True}


def analyze(text: str) -> dict:
    model = registry.load("sentiment")
    if model is None:
        return analyze_lexicon(text)
    label, conf = model.predict(text)
    probs = model.predict_proba(text)
    return {
        "label": label,
        "confidence": round(float(conf), 4),
        "probabilities": {k: round(float(v), 4) for k, v in probs.items()},
        "model": model.version,
        "is_fallback": False,
    }


def model_info() -> dict:
    model = registry.load("sentiment")
    if model is None:
        return {"available": False, "type": "lexicon"}
    return {
        "available": True,
        "type": "tfidf-logreg",
        "version": model.version,
        "labels": model.labels,
        "features": len(model.vocab),
        "metrics": model.metrics,
    }
