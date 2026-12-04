"""Inference regresi logistik di numpy murni.

Bobot dilatih dengan scikit-learn (`training/train_text_models.py`) lalu diekspor ke JSON,
sehingga proses serving hanya butuh numpy — bukan scipy + scikit-learn (~160 MB) yang
akan menembus batas 250 MB fungsi Vercel.

Dua bentuk didukung, mengikuti apa yang dihasilkan scikit-learn:
  - Biner  (2 kelas)  -> `coef` berbentuk (1, n_fitur); dipakai sigmoid.
  - Multikelas (>=3)  -> `coef` berbentuk (n_kelas, n_fitur); dipakai softmax.
Keduanya diverifikasi identik dengan prediksi scikit-learn di `training/train_text_models.py`.
"""

from __future__ import annotations

import math


def softmax(logits: list[float]) -> list[float]:
    if not logits:
        return []
    m = max(logits)
    exps = [math.exp(z - m) for z in logits]
    total = sum(exps)
    return [e / total for e in exps] if total else [1.0 / len(logits)] * len(logits)


def _sigmoid(z: float) -> float:
    if z >= 0:
        return 1.0 / (1.0 + math.exp(-z))
    e = math.exp(z)
    return e / (1.0 + e)


def logits(vec: list[float], coef: list[list[float]], intercept: list[float]) -> list[float]:
    return [sum(w * x for w, x in zip(row, vec)) + b for row, b in zip(coef, intercept)]


def predict_proba(vec: list[float], coef: list[list[float]], intercept: list[float]) -> list[float]:
    """Probabilitas tiap kelas, urut sesuai `labels` di artifact."""
    if len(coef) == 1:
        # Kasus biner: satu baris bobot mewakili kelas kedua (sklearn: classes_[1]).
        p1 = _sigmoid(logits(vec, coef, intercept)[0])
        return [1.0 - p1, p1]
    return softmax(logits(vec, coef, intercept))


def predict(vec: list[float], coef: list[list[float]], intercept: list[float], labels: list[str]) -> tuple[str, float]:
    probs = predict_proba(vec, coef, intercept)
    if not probs:
        return labels[0], 0.0
    best = max(range(len(probs)), key=lambda i: probs[i])
    return labels[best], probs[best]
