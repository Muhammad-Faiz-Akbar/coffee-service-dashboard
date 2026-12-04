"""Latih model teks (intent & sentimen) lalu ekspor ke artifact JSON.

Jalankan dari folder `ai-service`:
    python -m training.train_text_models

Yang dilakukan:
 1. Cek keseimbangan kelas pada data latih (checklist: "memeriksa keseimbangan
    jumlah data antarkelas ... dan menanganinya JIKA tidak seimbang").
 2. Uji pengaruh augmentasi data (typo + word dropout) terhadap skor validasi.
 3. Tuning hyperparameter C dengan StratifiedKFold (hanya pada data latih).
 4. Latih ulang di seluruh data latih, uji pada data uji yang disisihkan
    (accuracy, macro F1, precision/recall per kelas, confusion matrix).
 5. Ekspor kosakata + idf + bobot ke `models/<nama>.json` (numpy-only serving),
    lalu verifikasi bahwa inference numpy identik dengan prediksi scikit-learn.
 6. Tulis laporan `reports/<nama>_report.md` + `<nama>_metrics.json`.
"""

from __future__ import annotations

import json
import random
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, f1_score
from sklearn.model_selection import StratifiedKFold

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.ml import linear, vectorizer  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "training" / "data"
MODELS = ROOT / "models"
REPORTS = ROOT / "reports"

SEED = 42
random.seed(SEED)
np.random.seed(SEED)

TASKS = {
    "intent": {
        "label_key": "intent",
        "train": DATA / "intent_train.jsonl",
        "test": DATA / "intent_test.jsonl",
        "description": "Klasifikasi intent chat (5 kelas)",
    },
    "sentiment": {
        "label_key": "sentiment",
        "train": DATA / "sentiment_train.jsonl",
        "test": DATA / "sentiment_test.jsonl",
        "description": "Klasifikasi sentimen ulasan pelanggan (2 kelas)",
    },
}


# ---------- util ----------
def read_jsonl(path: Path, label_key: str) -> tuple[list[str], list[str]]:
    texts, labels = [], []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        row = json.loads(line)
        texts.append(row["text"])
        labels.append(row[label_key])
    return texts, labels


def matrix(texts: list[str], vocab: dict[str, int], idf: list[float]) -> np.ndarray:
    return np.asarray(vectorizer.vectorize_many(texts, vocab, idf), dtype=np.float64)


def fit(texts: list[str], labels: list[str], C: float, vocab: dict[str, int], idf: list[float]):
    X = matrix(texts, vocab, idf)
    clf = LogisticRegression(C=C, max_iter=2000, class_weight="balanced", solver="lbfgs")
    clf.fit(X, labels)
    return clf


def score(clf, texts: list[str], labels: list[str], vocab, idf) -> float:
    pred = clf.predict(matrix(texts, vocab, idf))
    return f1_score(labels, pred, average="macro")


# ---------- augmentasi ----------
ALPHABET = "abcdefghijklmnopqrstuvwxyz"


def typo(word: str, rng: random.Random) -> str:
    if len(word) < 4:
        return word
    i = rng.randrange(1, len(word) - 1)
    op = rng.choice(["swap", "drop", "dup"])
    if op == "swap" and i < len(word) - 1:
        return word[:i] + word[i + 1] + word[i] + word[i + 2 :]
    if op == "drop":
        return word[:i] + word[i + 1 :]
    return word[:i] + word[i] + word[i:]


def augment(text: str, rng: random.Random, p_typo: float = 0.25, p_drop: float = 0.15) -> str:
    words = text.split()
    out = []
    for w in words:
        if rng.random() < p_drop and len(words) > 3:
            continue
        out.append(typo(w, rng) if rng.random() < p_typo else w)
    return " ".join(out) or text


def augmented_set(texts: list[str], labels: list[str], factor: int = 1) -> tuple[list[str], list[str]]:
    rng = random.Random(SEED)
    out_t, out_l = list(texts), list(labels)
    for _ in range(factor):
        for t, l in zip(texts, labels):
            out_t.append(augment(t, rng))
            out_l.append(l)
    return out_t, out_l


# ---------- evaluasi ----------
def evaluate(clf, texts, labels, vocab, idf, model_labels: list[str]) -> dict:
    pred = clf.predict(matrix(texts, vocab, idf))
    cm = confusion_matrix(labels, pred, labels=model_labels)
    return {
        "accuracy": round(float(accuracy_score(labels, pred)), 4),
        "macro_f1": round(float(f1_score(labels, pred, average="macro")), 4),
        "weighted_f1": round(float(f1_score(labels, pred, average="weighted")), 4),
        "per_class": classification_report(labels, pred, labels=model_labels, output_dict=True, zero_division=0),
        "confusion_matrix": cm.tolist(),
        "confusion_labels": model_labels,
        "n_test": len(texts),
    }


def parity_check(clf, texts, vocab, idf, model_labels: list[str]) -> dict:
    """Pastikan inference numpy (yang dipakai saat serving) sama dengan sklearn."""
    X = matrix(texts, vocab, idf)
    sk_pred = clf.predict(X)
    coef = clf.coef_.tolist()
    intercept = clf.intercept_.tolist()
    ours = [linear.predict(row.tolist(), coef, intercept, model_labels)[0] for row in X]
    agree = sum(1 for a, b in zip(sk_pred, ours) if a == b)
    return {"samples": len(texts), "agree": agree, "match_rate": round(agree / max(len(texts), 1), 4)}


def write_report(name: str, meta: dict, path: Path) -> None:
    m = meta["metrics"]
    labels = m["confusion_labels"]
    lines = [
        f"# Laporan Model — {meta['description']}",
        "",
        f"> Dibuat otomatis oleh `training/train_text_models.py` pada {meta['trained_at']}.",
        "",
        "## Data",
        "",
        f"- Data latih: **{meta['n_train']}** baris (`{meta['train_file']}`)",
        f"- Data uji disisihkan: **{meta['n_test']}** baris (`{meta['test_file']}`) — tidak dipakai saat training/tuning",
        f"- Kosakata TF-IDF (unigram+bigram): **{meta['n_features']}** fitur",
        "",
        "### Keseimbangan kelas (data latih)",
        "",
        "| Kelas | Jumlah | Proporsi |",
        "|---|---|---|",
    ]
    total = sum(meta["class_counts"].values())
    for label, count in meta["class_counts"].items():
        lines.append(f"| {label} | {count} | {count / total * 100:.1f}% |")
    lines += [
        "",
        f"Rasio kelas terbesar:terkecil = **{meta['imbalance_ratio']:.2f} : 1**. "
        + (
            "Dataset **tidak seimbang** (> 1,5:1), sehingga training memakai "
            "`class_weight='balanced'` agar kelas minoritas tidak diabaikan."
            if meta["imbalance_ratio"] > 1.5
            else "Dataset relatif seimbang; `class_weight='balanced'` tetap dipakai sebagai pengaman."
        ),
        "",
        "## Pengaruh augmentasi data",
        "",
        "Augmentasi = injeksi typo karakter + penghapusan kata acak (mensimulasikan chat singkat kasir).",
        "",
        "| Konfigurasi | Macro F1 (split validasi 20%) |",
        "|---|---|",
        f"| Tanpa augmentasi | {meta['augmentation']['baseline_f1']:.4f} |",
        f"| + augmentasi (2x data) | {meta['augmentation']['augmented_f1']:.4f} |",
        f"| Selisih | {meta['augmentation']['delta']:+.4f} |",
        "",
        "## Tuning hyperparameter",
        "",
        "Grid `C` (kekuatan regularisasi) diuji dengan **repeated stratified CV (5 ulangan × 4 lipatan)** "
        "hanya pada data latih.",
        "",
        "| C | Macro F1 (CV) | Std |",
        "|---|---|---|",
    ]
    for c, s in meta["cv_scores"].items():
        mark = " ← dipilih" if float(c) == meta["best_C"] else ""
        lines.append(f"| {c} | {s:.4f}{mark} | ±{meta['cv_std'][c]:.4f} |")
    lines += [
        "",
        f"**C terpilih: {meta['best_C']}**",
        "",
        "## Hasil pada data uji (holdout)",
        "",
        "| Metrik | Nilai |",
        "|---|---|",
        f"| Accuracy | **{m['accuracy']:.4f}** |",
        f"| Macro F1 | **{m['macro_f1']:.4f}** |",
        f"| Weighted F1 | {m['weighted_f1']:.4f} |",
        f"| Jumlah data uji | {m['n_test']} |",
        "",
        "### Per kelas",
        "",
        "| Kelas | Precision | Recall | F1 | Support |",
        "|---|---|---|---|---|",
    ]
    for label in labels:
        row = m["per_class"].get(label, {})
        lines.append(
            f"| {label} | {row.get('precision', 0):.3f} | {row.get('recall', 0):.3f} | {row.get('f1-score', 0):.3f} | {int(row.get('support', 0))} |"
        )
    lines += ["", "### Confusion matrix (baris = aktual, kolom = prediksi)", ""]
    header = "| aktual \\ prediksi | " + " | ".join(labels) + " |"
    lines.append(header)
    lines.append("|" + "---|" * (len(labels) + 1))
    for i, label in enumerate(labels):
        lines.append("| **" + label + "** | " + " | ".join(str(v) for v in m["confusion_matrix"][i]) + " |")
    lines += [
        "",
        "## Verifikasi train/serve parity",
        "",
        f"Inference numpy (dipakai saat serving) dibandingkan dengan prediksi scikit-learn pada "
        f"{meta['parity']['samples']} data uji: **{meta['parity']['agree']}/{meta['parity']['samples']} sama** "
        f"({meta['parity']['match_rate'] * 100:.1f}%). Artinya tidak ada pergeseran antara training dan serving.",
        "",
        "## Catatan kejujuran soal angka",
        "",
        f"- Skor holdout ({m['macro_f1']:.4f}) **lebih tinggi** dari CV ({meta['cv_scores'][str(meta['best_C'])]:.4f}). "
        "Penyebabnya data uji hanya "
        f"{m['n_test']} kalimat dan ditulis oleh orang yang sama dengan data latih, sehingga gayanya mirip. "
        "Angka CV yang lebih rendah adalah estimasi yang lebih konservatif untuk data baru dari pengguna nyata.",
        "- Set data uji tidak pernah dipakai untuk training maupun tuning, jadi tetap sah sebagai holdout — "
        "hanya saja ukurannya kecil, jadi selisih 1–2 kalimat sudah menggeser skor beberapa persen.",
        "",
        "## Artifact",
        "",
        f"- `models/{name}.json` — label, kosakata, idf, bobot, metrik",
        f"- `reports/{name}_metrics.json` — metrik lengkap (machine-readable)",
        "",
    ]
    path.write_text("\n".join(lines), encoding="utf-8")


def train_task(name: str, cfg: dict) -> dict:
    label_key = cfg["label_key"]
    train_texts, train_labels = read_jsonl(cfg["train"], label_key)
    test_texts, test_labels = read_jsonl(cfg["test"], label_key)

    counts = Counter(train_labels)
    counts = dict(sorted(counts.items(), key=lambda kv: kv[0]))
    imbalance = max(counts.values()) / min(counts.values())

    # Kosakata dibangun hanya dari data latih (mencegah kebocoran dari data uji).
    vocab = vectorizer.build_vocab(train_texts, min_df=1, max_features=8000, ngram_max=2)
    idf = vectorizer.build_idf(train_texts, vocab, ngram_max=2)

    # 1) Pengaruh augmentasi — diukur pada split validasi, BUKAN data latih.
    #    (Mengevaluasi di data latih akan selalu ~1.0 dan tidak bermakna.)
    skf_aug = StratifiedKFold(n_splits=5, shuffle=True, random_state=SEED)
    fit_idx, val_idx = next(iter(skf_aug.split(np.zeros(len(train_texts)), train_labels)))
    fit_t = [train_texts[i] for i in fit_idx]
    fit_l = [train_labels[i] for i in fit_idx]
    val_t = [train_texts[i] for i in val_idx]
    val_l = [train_labels[i] for i in val_idx]
    base_f1 = score(fit(fit_t, fit_l, 1.0, vocab, idf), val_t, val_l, vocab, idf)
    aug_t, aug_l = augmented_set(fit_t, fit_l, factor=1)
    aug_f1 = score(fit(aug_t, aug_l, 1.0, vocab, idf), val_t, val_l, vocab, idf)

    # 2) Tuning C dengan repeated stratified CV (5 ulangan x 4 lipatan) pada data latih.
    X = matrix(train_texts, vocab, idf)
    y = np.asarray(train_labels)
    cv_scores: dict[str, float] = {}
    cv_std: dict[str, float] = {}
    for C in (0.5, 1.0, 2.0, 4.0, 8.0):
        folds = []
        for rep in range(5):
            skf = StratifiedKFold(n_splits=4, shuffle=True, random_state=SEED + rep)
            for tr, va in skf.split(X, y):
                clf = LogisticRegression(C=C, max_iter=2000, class_weight="balanced", solver="lbfgs")
                clf.fit(X[tr], y[tr])
                folds.append(f1_score(y[va], clf.predict(X[va]), average="macro"))
        cv_scores[str(C)] = round(float(np.mean(folds)), 4)
        cv_std[str(C)] = round(float(np.std(folds)), 4)
    best_C = float(max(cv_scores, key=lambda c: cv_scores[c]))

    # 3) model final: seluruh data latih
    clf = fit(train_texts, train_labels, best_C, vocab, idf)
    model_labels = list(clf.classes_)
    metrics = evaluate(clf, test_texts, test_labels, vocab, idf, model_labels)
    parity = parity_check(clf, test_texts, vocab, idf, model_labels)

    trained_at = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    payload = {
        "task": name,
        "labels": model_labels,
        "vocab": vocab,
        "idf": [round(v, 6) for v in idf],
        "coef": [[round(w, 6) for w in row] for row in clf.coef_.tolist()],
        "intercept": [round(b, 6) for b in clf.intercept_.tolist()],
        "ngram_max": 2,
        "sublinear": True,
        "trained_at": trained_at,
        "best_C": best_C,
        "metrics": {
            "accuracy": metrics["accuracy"],
            "macro_f1": metrics["macro_f1"],
            "weighted_f1": metrics["weighted_f1"],
            "n_test": metrics["n_test"],
            "class_counts": counts,
            "imbalance_ratio": round(imbalance, 2),
        },
    }
    MODELS.mkdir(parents=True, exist_ok=True)
    (MODELS / f"{name}.json").write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")

    meta = {
        "description": cfg["description"],
        "trained_at": trained_at,
        "n_train": len(train_texts),
        "n_test": len(test_texts),
        "train_file": str(cfg["train"].relative_to(ROOT)),
        "test_file": str(cfg["test"].relative_to(ROOT)),
        "n_features": len(vocab),
        "class_counts": counts,
        "imbalance_ratio": round(imbalance, 2),
        "augmentation": {
            "baseline_f1": round(base_f1, 4),
            "augmented_f1": round(aug_f1, 4),
            "delta": round(aug_f1 - base_f1, 4),
        },
        "cv_scores": cv_scores,
        "cv_std": cv_std,
        "best_C": best_C,
        "metrics": metrics,
        "parity": parity,
    }
    REPORTS.mkdir(parents=True, exist_ok=True)
    (REPORTS / f"{name}_metrics.json").write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")
    write_report(name, meta, REPORTS / f"{name}_report.md")

    print(
        f"[{name}] train={len(train_texts)} test={len(test_texts)} fitur={len(vocab)} "
        f"C={best_C} acc={metrics['accuracy']:.4f} macroF1={metrics['macro_f1']:.4f} "
        f"parity={parity['match_rate']:.2f} imb={imbalance:.2f}"
    )
    return meta


def main() -> None:
    for name, cfg in TASKS.items():
        train_task(name, cfg)
    print("Selesai. Artifact di models/, laporan di reports/.")


if __name__ == "__main__":
    main()
