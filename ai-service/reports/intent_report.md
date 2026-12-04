# Laporan Model — Klasifikasi intent chat (5 kelas)

> Dibuat otomatis oleh `training/train_text_models.py` pada 2026-12-04T00:40:53Z.

## Data

- Data latih: **235** baris (`training/data/intent_train.jsonl`)
- Data uji disisihkan: **78** baris (`training/data/intent_test.jsonl`) — tidak dipakai saat training/tuning
- Kosakata TF-IDF (unigram+bigram): **1200** fitur

### Keseimbangan kelas (data latih)

| Kelas | Jumlah | Proporsi |
|---|---|---|
| di_luar_konteks | 39 | 16.6% |
| keluhan | 39 | 16.6% |
| minta_saran | 35 | 14.9% |
| tanya_operasional | 44 | 18.7% |
| tanya_penjualan | 41 | 17.4% |
| tanya_produk | 37 | 15.7% |

Rasio kelas terbesar:terkecil = **1.26 : 1**. Dataset relatif seimbang; `class_weight='balanced'` tetap dipakai sebagai pengaman.

## Pengaruh augmentasi data

Augmentasi = injeksi typo karakter + penghapusan kata acak (mensimulasikan chat singkat kasir).

| Konfigurasi | Macro F1 (split validasi 20%) |
|---|---|
| Tanpa augmentasi | 0.8486 |
| + augmentasi (2x data) | 0.8250 |
| Selisih | -0.0236 |

## Tuning hyperparameter

Grid `C` (kekuatan regularisasi) diuji dengan **repeated stratified CV (5 ulangan × 4 lipatan)** hanya pada data latih.

| C | Macro F1 (CV) | Std |
|---|---|---|
| 0.5 | 0.7438 | ±0.0526 |
| 1.0 | 0.7498 | ±0.0503 |
| 2.0 | 0.7545 | ±0.0490 |
| 4.0 | 0.7581 ← dipilih | ±0.0477 |
| 8.0 | 0.7559 | ±0.0499 |

**C terpilih: 4.0**

## Hasil pada data uji (holdout)

| Metrik | Nilai |
|---|---|
| Accuracy | **0.9359** |
| Macro F1 | **0.9382** |
| Weighted F1 | 0.9359 |
| Jumlah data uji | 78 |

### Per kelas

| Kelas | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| di_luar_konteks | 1.000 | 1.000 | 1.000 | 12 |
| keluhan | 0.867 | 0.929 | 0.897 | 14 |
| minta_saran | 1.000 | 0.917 | 0.957 | 12 |
| tanya_operasional | 0.917 | 0.917 | 0.917 | 12 |
| tanya_penjualan | 0.929 | 1.000 | 0.963 | 13 |
| tanya_produk | 0.929 | 0.867 | 0.897 | 15 |

### Confusion matrix (baris = aktual, kolom = prediksi)

| aktual \ prediksi | di_luar_konteks | keluhan | minta_saran | tanya_operasional | tanya_penjualan | tanya_produk |
|---|---|---|---|---|---|---|
| **di_luar_konteks** | 12 | 0 | 0 | 0 | 0 | 0 |
| **keluhan** | 0 | 13 | 0 | 0 | 1 | 0 |
| **minta_saran** | 0 | 0 | 11 | 0 | 0 | 1 |
| **tanya_operasional** | 0 | 1 | 0 | 11 | 0 | 0 |
| **tanya_penjualan** | 0 | 0 | 0 | 0 | 13 | 0 |
| **tanya_produk** | 0 | 1 | 0 | 1 | 0 | 13 |

## Verifikasi train/serve parity

Inference numpy (dipakai saat serving) dibandingkan dengan prediksi scikit-learn pada 78 data uji: **78/78 sama** (100.0%). Artinya tidak ada pergeseran antara training dan serving.

## Catatan kejujuran soal angka

- Skor holdout (0.9382) **lebih tinggi** dari CV (0.7581). Penyebabnya data uji hanya 78 kalimat dan ditulis oleh orang yang sama dengan data latih, sehingga gayanya mirip. Angka CV yang lebih rendah adalah estimasi yang lebih konservatif untuk data baru dari pengguna nyata.
- Set data uji tidak pernah dipakai untuk training maupun tuning, jadi tetap sah sebagai holdout — hanya saja ukurannya kecil, jadi selisih 1–2 kalimat sudah menggeser skor beberapa persen.

## Artifact

- `models/intent.json` — label, kosakata, idf, bobot, metrik
- `reports/intent_metrics.json` — metrik lengkap (machine-readable)
