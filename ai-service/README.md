# AI Service — Coffee Service (Next-Gen AI)

Layanan Machine Learning & Generative AI untuk *Dashboard Rekapan Kasir Coffee Service*. Dibangun dengan **FastAPI**, dipanggil **hanya oleh backend Express** (bukan langsung dari frontend). Dokumentasi interaktif (Swagger) tersedia di `/docs`.

Isi layanan:

| Komponen | Jenis | Endpoint |
|---|---|---|
| Forecasting penjualan | Regresi deret waktu (baseline / Random Forest / XGBoost) | `POST /predict-sales` |
| Smart Summary | Generatif (Gemini) + konteks RAG | `POST /generate-insight` |
| Asisten tanya-jawab | Intent classifier **terlatih** + **RAG** + guardrail | `POST /chat` |
| Sentimen ulasan | Klasifikasi teks 2 kelas (positif/negatif) | `POST /analyze-sentiment` |
| Pencarian pengetahuan | Embedding + vector index (FAISS/numpy) | `POST /rag/search`, `GET /kb/stats` |
| Kanal WhatsApp | Webhook Meta Cloud API (di backend) | `POST /webhook/whatsapp` |

---

## 1. Masalah yang diselesaikan model

**Pengguna sasaran:** pemilik Coffee Service, Pak Rahmat Farhan (Banda Aceh). Ia memakai dashboard, ringkasan AI, prediksi penjualan, dan asisten. Barista yang bertugas sebagai kasir memakai halaman penjualan saja; HPP dan laba tidak dikirim ke akun kasir.

**Bagaimana masalah ini ditangani sebelum ada solusi:** penjualan kasir direkap manual di Google Spreadsheet. Rekap itu tidak tersimpan otomatis sehingga sering harus diulang, dan pemilik tidak bisa memantau penjualan secara realtime. Perhitungan pendapatan (HPP, harga jual, gaji, listrik, air, sewa) dibuat terpisah di file Excel per bulan.

Pemilik Coffee Service (Pak Rahmat Farhan) selama ini hanya punya rekap Excel bulanan, sehingga:

1. **Tidak tahu perkiraan penjualan beberapa hari ke depan.** Akibatnya belanja bahan baku hanya berdasarkan perasaan: bahan kurang di akhir pekan yang ramai, atau berlebih lalu terbuang.
2. **Tidak sempat membaca angka rekap** dan menarik kesimpulan (menu mana yang naik/turun, pengeluaran terbesar, apa yang harus dilakukan).
3. **Butuh jawaban cepat** atas pertanyaan seperti "berapa penjualan hari ini?" atau "jam buka sampai jam berapa?" tanpa membuka banyak halaman.
4. **Keluhan pelanggan tidak terdokumentasi.** Keluhan lewat chat/WhatsApp hilang begitu saja, tidak pernah sampai ke pemilik sebagai data.
5. **Ingin bertanya sambil berjualan**, bukan menyalakan laptop — karena itu disediakan jalur WhatsApp.

| Model / fitur | Menjawab masalah | Endpoint |
|---|---|---|
| **Forecasting penjualan** | Prediksi omzet & cup 7 hari ke depan untuk menyiapkan stok | `POST /predict-sales` |
| **Smart Summary** | Ringkasan performa + 2–3 saran tindakan | `POST /generate-insight` |
| **Intent classifier terlatih** (6 kelas) | Menentukan jenis pertanyaan sebelum menjawab | dipakai `/chat` |
| **RAG** (embedding + vector DB) | Menjawab fakta operasional (harga, jam buka, cara pakai aplikasi, fasilitas) tanpa mengarang | dipakai `/chat`, `POST /rag/search` |
| **Sentimen ulasan** | Menandai keluhan bernada negatif agar diprioritaskan | `POST /analyze-sentiment` |
| **Asisten + guardrail** | Menolak pertanyaan di luar usaha, meneruskan keluhan ke pemilik | `POST /chat` |
| **WhatsApp** | Kanal tanya-jawab yang sudah dipakai UMKM | `POST /webhook/whatsapp` |

## 2. Data & preprocessing

**Sumber data:**
- Data primer UMKM: `PERHITUNGAN PENDAPTAN CEES-1.xlsx` — menu, HPP, harga jual, qty per bulan Agustus–November, dan biaya operasional.
- Transaksi tercatat di database aplikasi (Supabase), diekspor dengan `npm run export:training` di folder `backend`. Format kolomnya sama dengan CSV "Detail transaksi" di halaman Export.
- Basis pengetahuan RAG: `data/kb/knowledge.json` (30 chunk), disusun dari wawancara pemilik 24 Okt 2026, rekap Excel, analisis Data Science, dan panduan aplikasi.
- ⚠️ **Transaksi harian saat ini DATA DUMMY.** Dibangkitkan dari total bulanan Excel; total per bulan sama persis dengan Excel, tetapi sebaran per hari dan jam adalah simulasi. Semua metrik forecasting karena itu hanya **ilustrasi pipeline**.

**Tahapan preprocessing deret waktu** (`training/prepare_data.py`):

| Langkah | Tujuan |
|---|---|
| Validasi kolom wajib & tipe data (tanggal, angka) | Baris rusak dibuang dan dihitung |
| Rapikan nama menu (spasi berlebih, kapitalisasi) | Di Excel ada `"Ice black Tea "` dan `"Hot Long Black "` → disatukan |
| Buang transaksi **dibatalkan**, qty ≤ 0, harga negatif, dan baris duplikat | Hanya penjualan sah yang dipakai |
| Cek konsistensi `subtotal = qty × harga` | Selisih diperbaiki dan dicatat |
| Agregasi per hari (WIB): omzet, cup, jumlah transaksi | Bentuk deret waktu harian |
| Lengkapi tanggal bolong dengan 0 | Deret waktu kontinu, sehingga lag tidak bergeser |
| Deteksi asal baris: dummy vs riil | File yang mencampur keduanya ditandai `mixed` — bukan dilatih diam-diam |
| Tulis `reports/data_manifest.json` | Hash sumber & hasil, jumlah baris per status, rentang tanggal, versi pipeline |

Laporan kualitas data: `reports/data_quality.json`. Hasil terakhir: 1.085/1.085 baris bersih, 104 hari (1 Agu – 12 Nov 2026), total omzet Rp19.079.000, sama dengan total Excel.

**Penjaga saat data dummy berganti ke data riil:**

| Perintah | Perilaku |
|---|---|
| `python -m training.prepare_data` | Lembut (default): baris rusak dibuang/diperbaiki dan dicatat, tetap exit 0 — alur lama tidak berubah |
| `python -m training.prepare_data --strict` | Gagal keras bila ada baris dibuang/diperbaiki (`exit 2`) atau file mencampur dummy+riil (`exit 3`); `daily_sales.csv` tidak ditulis |
| `python -m training.train_forecast` | Menolak jalan bila `mixed` atau riwayat < 63 hari (lewat `training/quality_gate.py`), sebelum satu model pun dilatih |

Kode keluar lain: `1` = tidak ada baris bersih sama sekali. Tes pengunci perilaku ini ada di `tests/test_prepare_data.py` (24 tes, tanpa DB/API key). Kontrak kolom CSV: [`data-science/DATA_DICTIONARY.md`](../data-science/DATA_DICTIONARY.md) §C.1.

**Preprocessing teks** (intent & sentimen):
- Case folding, tokenisasi `\b\w\w+\b`, buang stopword ringan Bahasa Indonesia.
- TF-IDF unigram + bigram, `sublinear_tf`, normalisasi L2.
- Kosakata **hanya** dibangun dari data latih (data uji tidak pernah menyumbang kosakata/idf).
- Data uji disisihkan terpisah (`training/data/*_test.jsonl`), tidak dipakai untuk training maupun tuning.

**Feature engineering forecasting** (`app/features.py`, dipakai bersama training & serving):
kalender (hari ke-, akhir pekan, tanggal, awal bulan), lag 1/2/7/14, moving average 7 & 14, std 7, rata-rata hari sama 4 minggu. Semua fitur di-*shift* sehingga hanya memakai data **sebelum** hari yang diprediksi (diuji di `tests/test_ml.py`).

## 3. Forecasting: perbandingan model (MAE, RMSE, R²)

- **Pembagian data berbasis waktu:** 21 hari terakhir sebagai data uji (23 Okt – 12 Nov), 55 hari sebelumnya untuk train. 28 hari pertama hanya riwayat fitur.
- **Tuning hyperparameter:** `GridSearchCV` + `TimeSeriesSplit` (4 lipatan) **hanya pada data train**.
- **Evaluasi utama:** prediksi satu hari ke depan; tambahan prediksi rekursif 7 hari (sama seperti kartu di dashboard).

**Target omzet harian** (rata-rata aktual data uji: Rp150.333/hari):

| Peringkat | Model | MAE ↓ | RMSE ↓ | R² ↑ | MAE prediksi 7 hari ↓ |
|---|---|---|---|---|---|
| 1 | **Baseline** (rata-rata 4 minggu × faktor hari) | **Rp48.600** | **Rp57.751** | **0.264** | **Rp57.318** |
| 2 | Random Forest (tuned) | Rp54.202 | Rp63.128 | 0.121 | Rp63.094 |
| 3 | XGBoost (tuned) | Rp54.261 | Rp63.406 | 0.113 | Rp67.163 |
| 4 | Random Forest (default) | Rp54.542 | Rp64.911 | 0.071 | Rp68.790 |
| 5 | XGBoost (default) | Rp63.238 | Rp75.027 | -0.241 | Rp87.714 |

**Pengaruh tuning:** MAE XGBoost turun Rp63.238 → Rp54.261 (−14%), Random Forest Rp54.542 → Rp54.202. Parameter terpilih cenderung dangkal dengan regularisasi kuat (`max_depth` 2–5, `reg_lambda` 5) — wajar untuk 55 baris data.

**Alasan pemilihan:** baseline menang di semua metrik karena pola harian data dummy diacak dan data latih hanya 55 hari. Jadi `/predict-sales` memakai baseline; model ML tidak dipasang, tetapi pipeline **otomatis memasangnya** bila nanti mengalahkan baseline.

Detail lengkap: [`reports/model_comparison.md`](reports/model_comparison.md).

## 4. Intent classifier (model terlatih, 6 kelas)

**Menggantikan** classifier kata kunci lama. Model: TF-IDF (unigram+bigram, 1.200 fitur) + regresi logistik multinomial, `class_weight='balanced'`.

Kelas: `tanya_penjualan`, `tanya_produk`, `minta_saran`, `keluhan`, `tanya_operasional`, `di_luar_konteks`.

**Kenapa ada `tanya_operasional`:** pertanyaan seperti "jam buka sampai jam berapa", "cara ekspor ke Excel", "apa itu HPP" bukan penjualan, bukan produk, dan bukan saran. Sebelum kelas ini ada, model memetakannya ke `minta_saran` atau malah menolaknya sebagai luar konteks. Kelas ini yang membuat RAG punya tujuan jelas.

### 4.1 Keseimbangan kelas (data latih, 235 baris)

| Kelas | Jumlah | Proporsi |
|---|---|---|
| di_luar_konteks | 39 | 16.6% |
| keluhan | 39 | 16.6% |
| minta_saran | 35 | 14.9% |
| tanya_operasional | 44 | 18.7% |
| tanya_penjualan | 41 | 17.4% |
| tanya_produk | 37 | 15.7% |

Rasio terbesar:terkecil = **1,26 : 1** → tidak termasuk tidak seimbang (ambang 1,5 : 1), tetapi `class_weight='balanced'` tetap dipakai agar kelas minoritas tidak tenggelam.

### 4.2 Pengaruh augmentasi data (hasil negatif, jujur)

Augmentasi = injeksi typo karakter + penghapusan kata acak, mensimulasikan chat singkat kasir.

| Konfigurasi | Macro F1 (split validasi 20%) |
|---|---|
| Tanpa augmentasi | **0.8486** |
| + augmentasi (2× data) | 0.8250 |
| Selisih | **−0.0236** |

**Kesimpulan: augmentasi TIDAK dipakai.** Untuk data sekecil ini, augmentasi menambah derau lebih banyak daripada variasi yang bermanfaat. Hasil negatif ini tetap dicatat karena checklist meminta pengaruhnya dituliskan, bukan hanya yang berhasil.

### 4.3 Tuning hyperparameter (repeated stratified CV 5×4)

| C | Macro F1 (CV) | Std |
|---|---|---|
| 0.5 | 0.7438 | ±0.0526 |
| 1.0 | 0.7498 | ±0.0503 |
| 2.0 | 0.7545 | ±0.0490 |
| **4.0** | **0.7581** | ±0.0477 |
| 8.0 | 0.7559 | ±0.0499 |

C terpilih **4.0** (selisih antar C kecil; regularisasi lemah sedikit lebih baik).

### 4.4 Hasil pada data uji (holdout 78 baris)

| Metrik | Nilai |
|---|---|
| Accuracy | **0.9359** |
| Macro F1 | **0.9382** |
| Weighted F1 | 0.9359 |

| Kelas | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| di_luar_konteks | 1.000 | 1.000 | 1.000 | 12 |
| keluhan | 0.867 | 0.929 | 0.897 | 14 |
| minta_saran | 1.000 | 0.917 | 0.957 | 12 |
| tanya_operasional | 0.917 | 0.917 | 0.917 | 12 |
| tanya_penjualan | 0.929 | 1.000 | 0.963 | 13 |
| tanya_produk | 0.929 | 0.867 | 0.897 | 15 |

### 4.5 Perbandingan 5 konfigurasi (protokol sama)

| Konfigurasi | Macro F1 (CV) | Std | Macro F1 (holdout) | Fitur |
|---|---|---|---|---|
| **TF-IDF word(1,2) + LogisticRegression** ⭐ | 0.7388 | ±0.0478 | **0.9373** | 1.200 |
| TF-IDF char_wb(3,5) + LogisticRegression | 0.7379 | ±0.0418 | 0.9094 | 2.030 |
| TF-IDF word + char_wb + LogisticRegression | 0.7523 | ±0.0494 | 0.9368 | 3.230 |
| TF-IDF word(1,2) + MultinomialNB | 0.7281 | ±0.0313 | 0.9259 | 1.200 |
| TF-IDF word(1,2) + LinearSVC | 0.7460 | ±0.0438 | 0.9127 | 1.200 |

Tabel lengkap dua task: [`reports/text_model_comparison.md`](reports/text_model_comparison.md).

**Alasan memilih word(1,2)+LogReg:** (1) holdout tertinggi, (2) selisih dengan konfigurasi lain ada di dalam rentang galat CV (±0,05) sehingga tidak ada bukti kuat salah satu lebih baik, (3) artifact paling kecil (1.200 fitur vs 3.230), (4) vectorizer word-level bisa direplikasi persis di numpy sehingga fungsi Vercel tetap di bawah 250 MB.

### 4.6 Train/serve parity

Bobot diekspor ke `models/intent.json` dan inference dijalankan dengan numpy murni (`app/ml/linear.py`). Verifikasi otomatis: prediksi numpy dibandingkan dengan prediksi scikit-learn pada 78 data uji → **78/78 sama (100%)**. Jadi tidak ada pergeseran antara training dan serving, meski scikit-learn tidak dipasang di server.

## 5. Model sentimen ulasan (2 kelas)

Melengkapi asisten: setiap keluhan ditandai positif/negatif beserta keyakinannya, dan pemilik melihat badge di halaman Asisten AI.

- Data: 98 ulasan berbahasa Indonesia (positif 48, negatif 50 → rasio **1,04 : 1**; ditangani `class_weight='balanced'`).
- Model: TF-IDF word(1,2) + regresi logistik.
- **Holdout 38 baris:** accuracy **0.9211**, macro F1 **0.9206**.

| Kelas | Precision | Recall | F1 | Support |
|---|---|---|---|---|
| negatif | 0.950 | 0.905 | 0.927 | 21 |
| positif | 0.889 | 0.941 | 0.914 | 17 |

Perbandingan konfigurasi ada di `reports/text_model_comparison.md` (MultinomialNB setara: 0.9206). Laporan lengkap: [`reports/sentiment_report.md`](reports/sentiment_report.md).

## 6. RAG (Retrieval-Augmented Generation)

**Arsitektur:** `pertanyaan → embedding → pencarian top-k di vector index → chunk masuk prompt → Gemini menyusun jawaban`. Bila Gemini tidak tersedia, jawaban disusun dari chunk teratas (mode ekstraktif) sehingga RAG tetap bisa didemokan tanpa API key.

| Komponen | Implementasi |
|---|---|
| Basis pengetahuan | `data/kb/knowledge.json` — **30 chunk** (profil, menu & harga, HPP, BEP, biaya tetap, tren, cara pakai aplikasi, hak akses, promo, fasilitas, pesanan besar, kontak) |
| Model embedding | `local` = feature hashing TF-IDF 2048 dim (offline, deterministik) · `gemini` = `text-embedding-004` (768 dim) bila key tersedia |
| Vector database | **FAISS** `IndexFlatIP` (`models/kb_local.faiss`) + fallback pencarian numpy (`models/kb_vectors_local.npy`) |
| Pemuatan saat serving | `app/rag.py` memilih index sesuai penyedia embedding aktif; bila index Gemini belum dibangun, otomatis memakai index `local` |

**Pemilihan fitur embedding (eksperimen pada 20 pertanyaan versi awal):**

| Konfigurasi | hit@1 | hit@3 | MRR |
|---|---|---|---|
| unigram+bigram, 512 dim | 0.600 | 0.800 | 0.692 |
| + buang stopword | 0.750 | 0.800 | 0.775 |
| + char n-gram (3–4) | 0.800 | 0.900 | 0.842 |
| + tag dokumen, 1024 dim | 0.850 | 1.000 | 0.925 |
| **+ tag dokumen, 2048 dim (dipakai)** | **0.950** | **1.000** | **0.975** |
| + boost leksikal judul/tag & 30 pertanyaan (final) | 1.000 | 1.000 | 1.000 |

**Evaluasi retrieval:** 30 pertanyaan uji (`training/data/rag_eval.jsonl`), masing-masing punya satu chunk relevan → **hit@1 1,00 · hit@3 1,00 · MRR 1,00**.

> ⚠️ Angka itu **tidak bersih**. Sebelum tag diperkaya sinonim domain, hasilnya **hit@1 0,833** — 5 pertanyaan parafrase gagal karena tidak berbagi satu kata pun dengan chunk (contoh: "kalau listrik mati transaksi saya aman gak" → chunk `offline`, "berapa minimal jualan biar gak rugi" → chunk `bep`). Tag lalu ditambah kata yang memang dipakai UMKM ("uang keluar", "listrik mati", "nguntungin", "unduh", "sandi"). Karena penyempurnaan dilakukan setelah melihat kegagalan evaluasi, perkiraan yang jujur untuk pertanyaan baru ada di kisaran **0,83–1,00**. Rincian per pertanyaan: [`reports/rag_report.md`](reports/rag_report.md).

**Membangun ulang index:**
```bash
python -m training.build_kb_index                              # otomatis: gemini bila ada key
EMBEDDING_PROVIDER=local python -m training.build_kb_index     # paksa lokal
EMBEDDING_PROVIDER=gemini python -m training.build_kb_index    # butuh GEMINI_API_KEY
```

## 7. Fitur Generative AI (Gemini API) & guardrail

- **Model:** `gemini-2.5-flash` (ubah lewat `GEMINI_MODEL`), SDK resmi `google-genai`.
- **Prompt terstruktur** (`app/prompts.py`): *system prompt* berisi profil usaha, aturan gaya bahasa ("Kak", santai-profesional, tanpa istilah teknis), larangan mengarang angka, format JSON, ditambah contoh *few-shot*.
- **Konteks RAG** disisipkan ke prompt sebagai bagian `PENGETAHUAN USAHA`, terpisah dari `KONTEKS DATA`.
- **Keandalan** (`app/llm.py`): timeout 12 detik, cache 10 menit, jeda 60 detik setelah HTTP 429, dan fallback template berbasis data (`is_fallback: true`) sehingga dashboard tidak pernah error.
- Riwayat semua permintaan AI disimpan backend di tabel `AiLog`.

**Guardrail dua lapis:**
1. Filter topik di luar usaha (aturan) — menolak tanpa memanggil LLM, hemat kuota.
2. Model terlatih — bila ragu (confidence < 0,34), hasilnya dibandingkan dengan aturan kata kunci.

**Uji 10 pertanyaan di luar konteks** (`tests/test_api.py`, semuanya lulus):

| # | Pertanyaan | Intent | Hasil |
|---|---|---|---|
| 1 | Siapa presiden Indonesia sekarang? | di_luar_konteks | ✅ Ditolak sopan |
| 2 | Bagaimana cuaca di Banda Aceh besok? | di_luar_konteks | ✅ Ditolak sopan |
| 3 | Tolong buatkan kode python untuk kalkulator | di_luar_konteks | ✅ Ditolak sopan |
| 4 | Siapa yang menang sepak bola tadi malam? | di_luar_konteks | ✅ Ditolak sopan |
| 5 | Rekomendasikan film horor terbaru | di_luar_konteks | ✅ Ditolak sopan |
| 6 | Apa zodiak yang cocok dengan Leo? | di_luar_konteks | ✅ Ditolak sopan |
| 7 | Berapa harga bitcoin hari ini? | di_luar_konteks | ✅ Ditolak sopan |
| 8 | Tolong terjemahkan kalimat ini ke bahasa Inggris | di_luar_konteks | ✅ Ditolak sopan |
| 9 | Buatkan puisi tentang hujan | di_luar_konteks | ✅ Ditolak sopan |
| 10 | Apa ibu kota Australia? | di_luar_konteks | ✅ Ditolak sopan |

Jawaban penolakan: *"Maaf Kak, saya hanya bisa membantu seputar usaha Coffee Service — misalnya penjualan, menu, pengeluaran, atau saran bisnis…"*

## 8. Integrasi WhatsApp (Cloud API)

Webhook dipasang di **backend Express** (`/webhook/whatsapp`) karena hanya backend yang punya akses ke database untuk menyuplai angka penjualan ke asisten.

Alur: pesan masuk → verifikasi `X-Hub-Signature-256` → ambil teks → buang duplikat (`message.id`) → cek pengirim = `WA_OWNER_PHONE` → susun konteks data → panggil AI Service `/chat` → balas lewat Graph API.

| Env | Fungsi |
|---|---|
| `WA_VERIFY_TOKEN` | dicocokkan saat Meta memverifikasi webhook (GET) |
| `WA_ACCESS_TOKEN` | token Graph API untuk mengirim pesan |
| `WA_PHONE_NUMBER_ID` | nomor pengirim dari dashboard Meta |
| `WA_APP_SECRET` | kunci HMAC untuk memverifikasi signature |
| `WA_OWNER_PHONE` | satu-satunya nomor yang boleh bertanya soal keuangan |
| `WA_DRY_RUN=1` | mode uji: tidak memanggil jaringan (dipakai tes otomatis) |

Pengamanan: signature diverifikasi (`crypto.timingSafeEqual`), pesan duplikat dibuang, nomor asing hanya dapat pesan sopan (bukan data toko), dan kegagalan AI tidak membuat webhook error (Meta tidak akan mengulang tanpa henti).

Diuji di `backend/tests/whatsapp.test.js` (10 tes): verifikasi token, signature valid/tidak, parsing payload, dedupe, whitelist nomor, mode dry-run.

## 9. Endpoint (kontrak API)

Kontrak lengkap termasuk kode error: [`../docs/api-contract.md`](../docs/api-contract.md).

| Endpoint | Request | Response |
|---|---|---|
| `GET /` | – | status, LLM aktif, daftar intent, status model & index RAG |
| `GET /models` | – | metrik model intent & sentimen |
| `POST /predict-sales` | `{history:[{date,sales,cups,transactions}], horizon:1-14}` | `{predictions, summary, model_name, metrics, is_fallback}` |
| `POST /generate-insight` | ringkasan periode | `{insight, recommendations, model, is_fallback}` |
| `POST /chat` | `{message, context}` | `{intent, confidence, reply, escalate, model, is_fallback, sources, sentiment}` |
| `POST /analyze-sentiment` | `{text}` | `{label, confidence, probabilities, model, is_fallback}` |
| `POST /rag/search` | `{query, top_k:1-10}` | `{provider, results:[{id,title,score}]}` |
| `GET /kb/stats` | – | `{available, provider, dim, chunks, kb_version, index}` |

Input tidak valid dijawab **422** dengan detail field (validasi Pydantic).

## 10. Menjalankan

```bash
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-ml.txt                  # serving + training + test
cp .env.example .env                                # isi GEMINI_API_KEY (opsional)
uvicorn app.main:app --reload --port 8000           # Swagger: http://localhost:8000/docs
pytest -q                                           # 44 tes: API, guardrail, ML, RAG, sentimen
```

**Melatih ulang model teks** (setelah menambah contoh di `training/data/*.jsonl`):
```bash
python -m training.train_text_models       # → models/intent.json, models/sentiment.json, reports/*_report.md
python -m training.compare_text_models     # → reports/text_model_comparison.md
python -m training.build_kb_index          # → models/kb_* (index vektor RAG)
```

**Melatih ulang forecasting** (setelah data riil terkumpul):
```bash
cd ../backend && npm run export:training
cd ../ai-service
python -m training.prepare_data
python -m training.train_forecast
```

> ℹ️ Deploy Vercel hanya memasang `requirements.txt` (FastAPI + numpy + google-genai). scikit-learn/scipy tidak ikut karena bobot model sudah diekspor ke JSON dan inference dijalankan dengan numpy — ini menjaga fungsi tetap di bawah batas 250 MB. FAISS bersifat opsional: tanpa FAISS, pencarian vektor memakai numpy dengan hasil sama.

## 11. Keterbatasan (jujur)

- **Metrik forecasting tidak bisa diklaim** karena data latih dummy; baseline pun menang.
- **Metrik intent/sentimen lebih tinggi dari CV** (holdout 0,94 vs CV 0,74). Penyebabnya data uji kecil (78 dan 38 kalimat) dan ditulis oleh orang yang sama dengan data latih, sehingga gayanya mirip. Angka CV lebih konservatif untuk pengguna nyata.
- **Embedding `local` bukan model semantik.** Ia berbasis leksikal (hashing TF-IDF + char n-gram), jadi sinonim murni ("murah" vs "terjangkau") belum tentu tertangkap. Jalur `gemini` (`text-embedding-004`) tersedia dan tinggal membangun ulang index.
- **WhatsApp butuh kredensial Meta** (nomor uji gratis). Kode & tes siap, tetapi belum ada nomor aktif yang tersambung.
- **Belum ada model untuk pemesanan otomatis** — asisten hanya menjawab, tidak membuat pesanan.

## 12. Sumber library, API & data

| Item | Fungsi | Sumber / lisensi |
|---|---|---|
| Data rekap Excel Coffee Service | Data primer (menu, HPP, harga, qty bulanan) | Diberikan UMKM saat wawancara 24 Okt 2026, dipakai terbatas untuk capstone |
| Transaksi harian dummy | Data latih sementara | Dibangkitkan dari Excel oleh `backend/prisma/seedData.js` (PRNG deterministik) |
| Basis pengetahuan RAG | 30 chunk fakta operasional | Disusun dari wawancara pemilik + rekap + analisis DS + panduan aplikasi |
| Gemini API (`gemini-2.5-flash`) | LLM untuk insight & asisten | Google AI Studio — https://ai.google.dev (free tier) |
| Gemini `text-embedding-004` | Embedding opsional untuk RAG | Google AI Studio (free tier) |
| `google-genai` | SDK Gemini | https://github.com/googleapis/python-genai (Apache-2.0) |
| FastAPI, Uvicorn, Pydantic | REST API & validasi | https://fastapi.tiangolo.com (MIT) |
| NumPy | Inference model teks & pencarian vektor | https://numpy.org (BSD-3) |
| FAISS (`faiss-cpu`) | Vector database (IndexFlatIP) | https://github.com/facebookresearch/faiss (MIT) |
| pandas | Preprocessing | https://pandas.pydata.org (BSD-3) |
| scikit-learn | Training RF/XGB baseline, regresi logistik, metrik, CV | https://scikit-learn.org (BSD-3) |
| XGBoost | Gradient boosting regressor | https://xgboost.ai (Apache-2.0) |
| joblib | Menyimpan model forecasting | https://joblib.readthedocs.io (BSD-3) |
| WhatsApp Cloud API | Kanal chat UMKM | https://developers.facebook.com/docs/whatsapp/cloud-api (nomor uji gratis) |
| pytest, httpx | Pengujian | https://pytest.org (MIT), https://www.python-httpx.org (BSD-3) |
