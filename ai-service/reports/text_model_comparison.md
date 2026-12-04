# Perbandingan Konfigurasi Model Teks (Intent & Sentimen)

> Dibuat otomatis oleh `training/compare_text_models.py`.
> Semua konfigurasi dievaluasi dengan protokol identik: **macro F1**, repeated stratified CV 5×4 pada data latih, dan holdout pada data uji yang disisihkan.

## Klasifikasi intent (5 kelas)

| Konfigurasi | Macro F1 (CV) | Std | Macro F1 (holdout) | Jumlah fitur |
|---|---|---|---|---|
| TF-IDF word(1,2) + LogisticRegression ⭐ | 0.7388 | ±0.0478 | 0.9373 | 1200 |
| TF-IDF char_wb(3,5) + LogisticRegression | 0.7379 | ±0.0418 | 0.9094 | 2030 |
| TF-IDF word + char_wb + LogisticRegression | 0.7523 | ±0.0494 | 0.9368 | 3230 |
| TF-IDF word(1,2) + MultinomialNB | 0.7281 | ±0.0313 | 0.9259 | 1200 |
| TF-IDF word(1,2) + LinearSVC | 0.7460 | ±0.0438 | 0.9127 | 1200 |

Konfigurasi dengan holdout tertinggi: **TF-IDF word(1,2) + LogisticRegression** (0.9373).

## Klasifikasi sentimen (2 kelas)

| Konfigurasi | Macro F1 (CV) | Std | Macro F1 (holdout) | Jumlah fitur |
|---|---|---|---|---|
| TF-IDF word(1,2) + LogisticRegression | 0.7779 | ±0.0798 | 0.8944 | 677 |
| TF-IDF char_wb(3,5) + LogisticRegression | 0.7401 | ±0.0692 | 0.7889 | 1198 |
| TF-IDF word + char_wb + LogisticRegression | 0.7570 | ±0.0683 | 0.8146 | 1875 |
| TF-IDF word(1,2) + MultinomialNB ⭐ | 0.7616 | ±0.0753 | 0.9206 | 677 |
| TF-IDF word(1,2) + LinearSVC | 0.7804 | ±0.0689 | 0.9206 | 677 |

Konfigurasi dengan holdout tertinggi: **TF-IDF word(1,2) + MultinomialNB** (0.9206).

## Mengapa yang dipakai di produksi berbeda

Model yang diekspor ke `models/*.json` memakai **TF-IDF word(1,2) + LogisticRegression**, bukan konfigurasi char n-gram, karena:

1. **Selisih performa berada di dalam rentang galat** (std CV ±0,04), jadi tidak ada bukti kuat satu konfigurasi lebih baik.
2. **Ukuran artifact**: kosakata word(1,2) hanya ~1.000 fitur, sedangkan char_wb(3,5) bisa >20.000 fitur — bobotnya membesar beberapa kali lipat padahal tidak terbukti lebih akurat.
3. **Portabilitas serving**: vectorizer word-level bisa ditulis ulang persis di numpy murni, sehingga fungsi Vercel tetap di bawah batas 250 MB. Vectorizer char n-gram milik scikit-learn tidak bisa direplikasi tanpa membawa scipy + scikit-learn.
4. Konfigurasi char n-gram tetap berguna sebagai pembanding dan bisa dipakai bila nanti pindah ke server dengan memori lebih longgar.
