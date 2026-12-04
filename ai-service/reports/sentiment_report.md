# Laporan Model — Klasifikasi sentimen ulasan pelanggan (2 kelas)

> Dibuat otomatis oleh `training/train_text_models.py` pada 2026-12-04T00:40:54Z.

## Data

- Data latih: **98** baris (`training/data/sentiment_train.jsonl`)
- Data uji disisihkan: **38** baris (`training/data/sentiment_test.jsonl`) — tidak dipakai saat training/tuning
- Kosakata TF-IDF (unigram+bigram): **677** fitur

### Keseimbangan kelas (data latih)

| Kelas | Jumlah | Proporsi |
|---|---|---|
| negatif | 50 | 51.0% |
| positif | 48 | 49.0% |

Rasio kelas terbesar:terkecil = **1.04 : 1**. Dataset relatif seimbang; `class_weight='balanced'` tetap dipakai sebagai pengaman.

## Pengaruh augmentasi data

Augmentasi = injeksi typo karakter + penghapusan kata acak (mensimulasikan chat singkat kasir).

| Konfigurasi | Macro F1 (split validasi 20%) |
|---|---|
| Tanpa augmentasi | 0.8000 |
| + augmentasi (2x data) | 0.8000 |
| Selisih | +0.0000 |

## Tuning hyperparameter

Grid `C` (kekuatan regularisasi) diuji dengan **repeated stratified CV (5 ulangan × 4 lipatan)** hanya pada data latih.

| C | Macro F1 (CV) | Std |
|---|---|---|
| 0.5 | 0.7741 | ±0.0723 |
| 1.0 | 0.7741 | ±0.0723 |
| 2.0 | 0.7781 | ±0.0626 |
| 4.0 | 0.7781 | ±0.0652 |
| 8.0 | 0.7821 ← dipilih | ±0.0635 |

**C terpilih: 8.0**

## Hasil pada data uji (holdout)

| Metrik | Nilai |
|---|---|
| Accuracy | **0.9211** |
| Macro F1 | **0.9206** |
| Weighted F1 | 0.9212 |
| Jumlah data uji | 38 |

### Per kelas

| Kelas | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| negatif | 0.950 | 0.905 | 0.927 | 21 |
| positif | 0.889 | 0.941 | 0.914 | 17 |

### Confusion matrix (baris = aktual, kolom = prediksi)

| aktual \ prediksi | negatif | positif |
|---|---|---|
| **negatif** | 19 | 2 |
| **positif** | 1 | 16 |

## Verifikasi train/serve parity

Inference numpy (dipakai saat serving) dibandingkan dengan prediksi scikit-learn pada 38 data uji: **38/38 sama** (100.0%). Artinya tidak ada pergeseran antara training dan serving.

## Catatan kejujuran soal angka

- Skor holdout (0.9206) **lebih tinggi** dari CV (0.7821). Penyebabnya data uji hanya 38 kalimat dan ditulis oleh orang yang sama dengan data latih, sehingga gayanya mirip. Angka CV yang lebih rendah adalah estimasi yang lebih konservatif untuk data baru dari pengguna nyata.
- Set data uji tidak pernah dipakai untuk training maupun tuning, jadi tetap sah sebagai holdout — hanya saja ukurannya kecil, jadi selisih 1–2 kalimat sudah menggeser skor beberapa persen.

## Artifact

- `models/sentiment.json` — label, kosakata, idf, bobot, metrik
- `reports/sentiment_metrics.json` — metrik lengkap (machine-readable)
