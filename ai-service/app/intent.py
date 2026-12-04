"""Klasifikasi intent chat.

Dua lapis:
 1. `classify_rules` — aturan kata kunci (cadangan bila artifact model belum ada).
 2. `classify` — model terlatih (TF-IDF + regresi logistik, lihat
    `training/train_text_models.py`), dengan filter luar-konteks berbasis aturan
    sebagai pertahanan berlapis agar guardrail tidak bergantung pada model.

Minimal 4 intent sesuai checklist + 1 intent penolakan:
  tanya_penjualan, tanya_produk, minta_saran, keluhan, di_luar_konteks
"""

from __future__ import annotations

import re

from .ml import registry

INTENTS = ["tanya_penjualan", "tanya_produk", "minta_saran", "keluhan", "tanya_operasional", "di_luar_konteks"]

KEYWORDS: dict[str, list[str]] = {
    "keluhan": [
        "keluhan", "komplain", "complain", "kecewa", "lambat", "lama banget", "salah input", "rusak", "error",
        "tidak bisa", "gak bisa", "nggak bisa", "masalah", "bug", "macet", "hilang", "kurang ramah", "basi",
        "salah", "dibatalkan", "telat", "cuek", "kotor",
    ],
    "tanya_operasional": [
        "jam buka", "jam operasional", "buka sampai", "tutup jam", "lokasi", "alamat", "di mana", "dimana",
        "cara ekspor", "cara export", "cara cetak", "cara login", "cara tambah", "cara ubah", "cara hapus",
        "cara batal", "cara membatalkan", "cara pakai", "cara mencatat", "offline", "internet mati", "kontak",
        "instagram", "tiktok", "whatsapp", "wifi", "password", "apa itu", "apa arti", "apa bedanya", "metode bayar",
        "qris", "transfer", "reservasi", "kapasitas", "biaya langganan", "data dummy", "aman",
    ],
    "minta_saran": [
        "saran", "rekomendasi", "strategi", "tips", "ide", "bagaimana cara", "gimana cara", "meningkatkan",
        "naikkan", "menaikkan", "tingkatkan", "promo", "promosi", "evaluasi", "sebaiknya", "harus apa", "hemat",
        "mengurangi", "kurangi", "target", "biar", "supaya",
    ],
    "tanya_produk": [
        "menu", "produk", "minuman", "kopi", "harga", "laris", "terlaris", "favorit", "paling banyak dibeli",
        "sanger", "latte", "tea", "teh", "espresso", "long black", "peach", "lemon", "black moon", "aren",
        "extra shot", "hpp", "stok", "murah", "mahal", "rasa",
    ],
    "tanya_penjualan": [
        "penjualan", "omzet", "omset", "pendapatan", "pemasukan", "pengeluaran", "laba", "untung", "rugi",
        "saldo", "transaksi", "terjual", "jual", "rekap", "keuangan", "uang", "hari ini", "bulan ini",
        "minggu ini", "kemarin", "berapa", "biaya", "modal", "cup", "kas", "qris", "tunai", "prediksi", "ramai",
        "bep", "balik modal", "margin",
    ],
}

# Topik yang jelas di luar usaha — langsung ditolak walau ada kata kunci umum seperti "berapa".
OFF_TOPIC = [
    "presiden", "politik", "pemilu", "partai", "cuaca", "gempa", "sepak bola", "bola", "film", "lagu",
    "pacar", "zodiak", "ramalan", "game", "coding", "python", "javascript", "matematika", "pr ", "tugas sekolah",
    "resep rendang", "resep masakan", "bitcoin", "saham", "crypto", "kripto", "agama", "gosip", "artis",
    "ibukota", "ibu kota", "planet", "sejarah", "terjemahkan", "translate", "puisi", "pantun", "berita",
    "relativitas", "everest", "lampu", "panel surya", "blockchain", "cpns", "kurs dollar", "gunung",
]

PRIORITY = ["keluhan", "tanya_operasional", "minta_saran", "tanya_produk", "tanya_penjualan"]


def _norm(text: str) -> str:
    return " " + re.sub(r"\s+", " ", text.lower()).strip() + " "


def is_off_topic(message: str) -> bool:
    text = _norm(message)
    return any(k in text for k in OFF_TOPIC)


def classify_rules(message: str) -> tuple[str, float]:
    text = _norm(message)
    if any(k in text for k in OFF_TOPIC):
        return "di_luar_konteks", 0.9

    scores = {intent: sum(1 for k in words if k in text) for intent, words in KEYWORDS.items()}
    best = max(scores.values())
    if best == 0:
        return "di_luar_konteks", 0.6

    intent = next(i for i in PRIORITY if scores[i] == best)
    confidence = min(0.55 + 0.15 * best, 0.95)
    return intent, round(confidence, 2)


def classify(message: str) -> tuple[str, float]:
    """Intent + keyakinan. Model terlatih dipakai bila artifact tersedia."""
    if is_off_topic(message):
        # Pertahanan berlapis: topik jelas di luar usaha ditolak tanpa melihat model.
        return "di_luar_konteks", 0.95

    model = registry.load("intent")
    if model is None:
        return classify_rules(message)

    label, conf = model.predict(message)
    # Model ragu (kalimat sangat pendek) -> bandingkan dengan aturan kata kunci.
    if conf < 0.34:
        rule_label, rule_conf = classify_rules(message)
        if rule_label != "di_luar_konteks" and rule_conf >= conf:
            return rule_label, rule_conf
    return label, round(float(conf), 4)


def model_info() -> dict:
    model = registry.load("intent")
    if model is None:
        return {"available": False, "type": "rules"}
    return {
        "available": True,
        "type": "tfidf-logreg",
        "version": model.version,
        "labels": model.labels,
        "features": len(model.vocab),
        "metrics": model.metrics,
    }
