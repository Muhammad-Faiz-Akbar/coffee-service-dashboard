# Review Kesesuaian Checklist Tech Stack — Coffee Service (A26-CS276)

Tanggal review: 3 Desember 2026
Repo: `siddiqmifthahul/coffee-service-dashboard` (commit `c32880f`, 8 commit, branch `main`)
Aplikasi live: https://coffee-service-dashboard.vercel.app
Dokumen acuan: `konteks/Copy of [Asah 2026] Checklist Tech Stack.xlsx` + `konteks/[Asah 2026] Project Plan - A26-CS276 (1).pdf`

---

## 0. Metode review

Review dilakukan dengan tiga sumber bukti, bukan hanya membaca README:

1. **Uji langsung aplikasi live** (browser 1440×900 dan 390×844): login owner & kasir, keliling 10 halaman, simpan transaksi, batalkan transaksi, hitung kembalian, buka sheet keranjang di ponsel, menu "Lainnya".
2. **Uji endpoint API live** (`coffee-service-api.vercel.app`, `coffee-service-ai.vercel.app`): auth, role (401/403), validasi (422), rekap (daily/summary 5-day/week/month), export xlsx/csv, AI insight/forecast/chat, Swagger.
3. **Uji kode lokal**: `npm test` backend (vitest), `pytest tests/test_api.py` ai-service, pembacaan `reportCore.js`, `outbox.js`, `aiClient.js`, `intent.py`, skema Prisma, dan verifikasi angka Excel UMKM dengan `openpyxl`.

Keterangan status:

- ✅ **Terpenuhi** — ada bukti nyata (live, API, atau kode + tes)
- ⚠️ **Sebagian / perlu bukti** — ada tapi tidak lengkap, tidak bisa diverifikasi, atau hanya jalan di lokal
- ❌ **Belum terpenuhi** — tidak ada implementasinya

---

## 1. Ringkasan skor

| Learning Path | Main Quest | Side Quest | Total item | Status ✅ / ⚠️ / ❌ |
|---|---|---|---|---|
| Full-Stack | 6/6 | 15/16 | 22 | 20 / 2 / 0 |
| Gen AI | 6/7 | 6/12 | 19 | 12 / 4 / 3 |
| Data Science | 7/7 | 12/14 | 21 | 19 / 2 / 0 |
| **Total** | **19/20** | **33/42** | **62** | **51 / 8 / 3** |

Kesimpulan satu paragraf: **produk web-nya solid dan benar-benar jalan** — autosave, rekap multi-periode, export 8 sheet, role kasir/owner, dan tampilan ponsel semuanya terbukti berfungsi. Yang belum beres bukan di aplikasi web, tapi di sisi Gen AI (tidak ada RAG, intent masih kata kunci, WhatsApp belum ada) dan di **konfigurasi deploy** (Gemini tidak aktif sehingga semua AI jatuh ke mode template, dan data berhenti 12 Nov sehingga dashboard hari ini tampil kosong).

---

## 2. Full-Stack (Web)

### 2.1 Main Quest — 6/6

| # | Item | Status | Bukti |
|---|---|---|---|
| 1 | Masalah UMKM jelas untuk pengguna spesifik | ✅ | Masalah: rekap kasir manual di spreadsheet, rawan hilang, tidak bisa dipantau jarak jauh. Pengguna: kasir + pemilik. Konsisten di README, Project Plan, dan UI (role `owner`/`kasir`). |
| 2 | Minimal 2 fitur utama | ✅ | Penjualan/autosave, rekap harian, rekap 5-harian/mingguan/bulanan, dashboard KPI + grafik, export Excel/CSV, riwayat + void beralasan, menu & HPP, kelola pengguna. |
| 3 | Hasil sesuai aksi/input pengguna | ✅ | Diuji live: simpan 1× Espresso → "Penjualan hari ini Rp 10.000 / 1 transaksi" dan baris transaksi muncul; void → KPI kembali Rp 0 dan baris berlabel "Dibatalkan". Hitung kembalian: total Rp 36.000, bayar 50rb → "Kembalian: Rp 14.000". |
| 4 | Tanda jelas saat berhasil/gagal/diproses | ✅ | Toast `Menyimpan transaksi Rp …` → `Transaksi tersimpan · Rp …` / `Transaksi ditolak…` / `Koneksi terputus… disimpan di perangkat`. Ada empty state informatif di semua tabel. Label "Mode cadangan" saat AI fallback. |
| 5 | Mudah dipakai UMKM + panduan jelas | ✅ | Panduan operasional kasir/pemilik di README, hint in-app ("Ketuk menu di sebelah…", "Catat pengeluaran di halaman Kas"), label bahasa Indonesia, preset alasan void. |
| 6 | Publik online, termasuk ponsel | ✅ | Vercel (region sin1). Diuji 390×844: bottom nav 5 item, sheet keranjang, semua halaman terbuka tanpa overflow horizontal. |

### 2.2 Side Quest — Arsitektur & Teknologi (5/5)

| # | Item | Status | Bukti |
|---|---|---|---|
| 7 | FE & BE decoupled | ✅ | 3 project Vercel terpisah; FE memanggil `https://coffee-service-api.vercel.app/api/v1`; CORS dikonfigurasi via env. |
| 8 | FE pakai module bundler | ✅ | Vite 8 + `@vitejs/plugin-react` (`vite.config.js`). |
| 9 | BE Express + URL `/api/v1/resource` | ✅ | `app.use('/api/v1', v1)` dengan `/auth`, `/products`, `/transactions`, `/reports`, `/exports`, `/ai`, `/users`. |
| 10 | CSS framework + UI modern | ✅ | Tailwind CSS 4 (`@tailwindcss/vite`) + design token sendiri (`--color-brand-*`, palet grafik CVD), komponen `ui.jsx`, ikon lucide. Bukan template polos. |
| 11 | Networking call pakai Axios | ✅ | `frontend/src/lib/api.js`: instance axios + interceptor token + handler 401. |

### 2.3 Side Quest — Integrasi & Data (4/4)

| # | Item | Status | Bukti |
|---|---|---|---|
| 12 | Data tersimpan persisten | ✅ | Postgres Supabase via Prisma; data transaksi/ kas/ menu/ AI log bertahan lintas sesi. |
| 13 | Gen AI diakses lewat backend, bukan FE | ✅ | `backend/src/services/aiClient.js` satu-satunya pemanggil; AI service tidak punya CORS untuk origin FE. |
| 14 | Hasil Data Science tampil di fitur relevan | ✅ | Kartu "Prediksi penjualan 7 hari" (MAE, model name), grafik pemasukan vs pengeluaran, menu terlaris, pengeluaran per kategori. |
| 15 | Riwayat layanan Gen AI tersimpan di DB | ✅ | Tabel `AiLog` (`type/request/response/isFallback/userId`), endpoint `/ai/history`, riwayat chat tampil di halaman Asisten AI. |

### 2.4 Side Quest — Keandalan (2/2)

| # | Item | Status | Bukti |
|---|---|---|---|
| 16 | Validasi schema di backend (Joi) | ✅ | Uji live: `POST /transactions` tanpa item → 422 dengan pesan per field (`clientId` min 8, `items` min 1, `paymentMethod` enum). `POST /products` harga negatif → 422. |
| 17 | Tangani kegagalan app/AI/DS dengan pesan jelas | ✅ | `errorHandler` memetakan P2002→409, P2025→404, DB mati→503 "Data Anda belum hilang…"; AI timeout 15 s → fallback template + label "Mode cadangan"; antrean offline + toast peringatan. |

### 2.5 Side Quest — Pengalaman Pengguna (4/5)

| # | Item | Status | Bukti |
|---|---|---|---|
| 18 | Mockup dibuat sebelum pengembangan | ⚠️ | Tidak ada file mockup/wireframe/Figma di repo maupun di `konteks/`. Tidak bisa diverifikasi dari artefak. (Bisa ditutup dengan melampirkan tautan Figma/PNG desain ke README.) |
| 19 | Antarmuka responsif dengan keputusan desain jelas | ✅ | Responsif terbukti (desktop sidebar ↔ mobile bottom nav + sheet). Catatan: di 390 px tab "Harian/5 Hari/Mingguan/Bulanan" bertumpuk dengan judul kartu grafik, dan konten bawah tertutup bottom nav (kurang padding). |
| 20 | Riwayat kode di Git/GitHub | ✅ | Repo publik GitHub. Catatan: hanya 8 commit, sebagian besar commit besar sekaligus (bukan riwayat inkremental). |
| 21 | Kontrak API disepakati dengan Gen AI & DS sebelum pengembangan | ⚠️ | Kontrak didokumentasikan (README §Kontrak API + Swagger otomatis FastAPI), tapi tidak ada dokumen kontrak terpisah/bertanggal sebagai bukti "sebelum pengembangan". |
| 22 | Deploy ke free tier | ✅ | Vercel (FE/BE/AI) + Supabase free; `render.yaml` sebagai alternatif. Tidak ada kartu kredit. |

---

## 3. Gen AI

### 3.1 Main Quest — 6/7

| # | Item | Status | Bukti |
|---|---|---|---|
| 1 | Permasalahan model dijelaskan di README | ✅ | `ai-service/README.md` §1: tiga masalah konkret (tidak tahu proyeksi penjualan, tidak sempat baca rekap, butuh jawaban cepat) + tabel model→masalah→endpoint. |
| 2 | Model disesuaikan dengan data dari tim DS | ✅ | Input dari `PERHITUNGAN PENDAPTAN CEES-1.xlsx` (data primer UMKM) + ekspor transaksi DB; preprocessing menyatukan nama menu yang tidak konsisten di Excel. |
| 3 | Preprocessing sebelum model | ✅ | `training/prepare_data.py`: validasi tipe, pembersihan nama, buang void/qty≤0/duplikat, cek `subtotal = qty × harga`, agregasi harian WIB, isi tanggal kosong dengan 0. Laporan `reports/data_quality.json` (1.085/1.085 baris bersih). |
| 4 | Sumber data/library dicantumkan di README | ✅ | Tabel §7: Excel UMKM, dummy generator, Gemini API, google-genai, FastAPI, pandas, scikit-learn, XGBoost, joblib, pytest — lengkap dengan lisensi/URL. |
| 5 | Fitur generatif AI memakai API proprietary | ⚠️ | Kode lengkap: `google-genai` + `gemini-2.5-flash`, prompt terstruktur, cache, fallback. **Tapi di produksi `GET https://coffee-service-ai.vercel.app/` menjawab `"llm":"fallback-only"`** → `GEMINI_API_KEY` tidak terpasang, jadi seluruh insight/chat live keluar dari template (`model: "template"`, `is_fallback: true`). Fitur tidak bisa didemokan sebagai Gen AI sungguhan. |
| 6 | Bandingkan ≥2 model, metrik sama, tabel + alasan | ✅ | 5 konfigurasi (Baseline, RF, RF-tuned, XGB, XGB-tuned) × 2 target, metrik MAE/RMSE/R² + MAE 7 hari, hyperparameter terbaik, alasan pemilihan (baseline menang karena data dummy), plus keterbatasan. |
| 7 | REST API FastAPI online untuk serving model | ✅ | Live di `coffee-service-ai.vercel.app`, `/docs` 200, `/predict-sales` mengembalikan prediksi + `model_name` + `metrics`. |

### 3.2 Side Quest — Pengembangan Model AI (3/4 + 1 N/A)

| # | Item | Status | Bukti |
|---|---|---|---|
| 8 | Cek keseimbangan kelas + penanganan | ⚠️ N/A | Tugasnya regresi deret waktu (omzet & cup), bukan klasifikasi, jadi tidak ada kelas. Belum ada pernyataan eksplisit di README bahwa item ini tidak berlaku. |
| 9 | Teknik peningkatan kinerja + tulis pengaruhnya | ✅ | GridSearchCV + TimeSeriesSplit 4 lipatan hanya pada train; pengaruh ditulis: XGBoost MAE Rp 63.238 → Rp 54.261 (−14%), RF Rp 54.542 → Rp 54.202. |
| 10 | Uji dengan data holdout + metrik + tulis di README | ✅ | 21 hari terakhir (23 Okt–12 Nov) holdout, 55 hari train, 28 hari awal untuk riwayat fitur; metrik ditulis per model. |
| 11 | Model tambahan (mis. klasifikasi sentimen ≥2 kelas) | ❌ | Tidak ada model tambahan. `intent.py` hanya aturan kata kunci. |

### 3.3 Side Quest — Fitur AI Generatif & Model Pendukung (2/4)

| # | Item | Status | Bukti |
|---|---|---|---|
| 12 | Sistem RAG (generation + embedding + vector DB) | ❌ | Tidak ada ChromaDB/FAISS/embedding sama sekali (`grep -ri "chroma\|faiss\|embedding\|vector"` → 0 hasil). Konteks jawaban dirakit langsung dari query database, bukan retrieval vektor. Project Plan juga menyebut ChromaDB — belum terwujud. |
| 13 | Model hasil Main Quest jadi intent classifier ≥4 intent + routing | ⚠️ | 5 intent ada (`tanya_penjualan`, `tanya_produk`, `minta_saran`, `keluhan`, `di_luar_konteks`), routing bekerja (keluhan → `escalate: true`, di luar konteks → ditolak tanpa LLM). **Tapi masih rule-based keyword scoring, bukan model terlatih** — README sendiri menyebut "bisa diganti model terlatih". |
| 14 | Prompt terstruktur (template/few-shot) | ✅ | `app/prompts.py`: system prompt berisi profil usaha, gaya bahasa ("Kak", santai-profesional), larangan mengarang angka, format JSON, plus few-shot. |
| 15 | Guardrail out-of-context + uji ≥10 pertanyaan + tulis hasil | ✅ | 10 pertanyaan diuji di README (politik, cuaca, coding, bola, film, zodiak, bitcoin, terjemahan, puisi, geografi). Saya jalankan `pytest tests/test_api.py` → **21 passed**; live: "Siapa presiden Indonesia sekarang?" → ditolak sopan dengan `intent: di_luar_konteks`. |

### 3.4 Side Quest — Penyajian dan Integrasi (3/4)

| # | Item | Status | Bukti |
|---|---|---|---|
| 16 | Kontrak API disepakati dengan Full-stack sebelum dev | ⚠️ | Endpoint & bentuk request/response didokumentasikan di README §5 dan di Swagger, tapi tanpa dokumen kontrak formal/bertanggal. |
| 17 | Tangani input tidak valid & kegagalan AI (lambat/kuota) | ✅ | Pydantic → 422 dengan detail field (diuji: `horizon: 99` ditolak); timeout 12 s; cache 10 menit; jeda 60 s setelah HTTP 429; fallback template sehingga dashboard tidak pernah error. |
| 18 | Integrasi ke kanal yang dipakai UMKM (WhatsApp/Telegram) | ❌ | Tidak ada kode WhatsApp/Telegram sama sekali. Padahal Project Plan mencantumkannya sebagai fitur **Tambahan** dengan PIC Novendy & Mifthahul. |
| 19 | Dokumentasi API yang bisa dicoba langsung | ✅ | Swagger UI live di `/docs` (OpenAPI 3.1.0, judul "Coffee Service AI API"). |

---

## 4. Data Science

### 4.1 Main Quest — 7/7

| # | Item | Status | Bukti |
|---|---|---|---|
| 1 | Identifikasi masalah UMKM + peran data | ✅ | `data-science/README.md`: masalah penurunan omzet, margin menyusut, ketergantungan 1–2 menu; peran data dijelaskan. |
| 2 | Merumuskan pertanyaan bisnis | ✅ | 4 pertanyaan (P1 laba per menu, P2 tren omzet, P3 break-even cup/hari, P4 margin vs popularitas) beserta temuan singkat. |
| 3 | Seluruh tahapan data wrangling | ✅ | Assessing (9 nama berakhiran spasi, 3 kapitalisasi, 8 sel qty kosong, November parsial) → cleaning → verifikasi otomatis. |
| 4 | Olah & analisis data + penjelasan proses/hasil | ✅ | `notebooks/analisis_coffee_service.ipynb` + 4 figur (`p1`–`p4`). |
| 5 | Temuan & rekomendasi mudah dipahami | ✅ | Ringkasan per pertanyaan dengan angka konkret: Ice Sanger Cees ±33% laba kotor, omzet/hari turun 32% di September, BEP ±5,5 cup/hari, Sunny Lemon 0 terjual 4 bulan. |
| 6 | Menyediakan data/hasil untuk tim lain + cara pakai | ✅ | `data/processed/*.csv` (ringkasan bulanan, per menu, biaya operasional), `DATA_DICTIONARY.md`, dan README yang menyebut CSV ini dipakai tim AI. |
| 7 | Memeriksa ketepatan data sebelum dipakai | ✅ | Notebook melakukan `assert` terhadap baris TOTAL Excel. **Saya verifikasi ulang independen** dari file `.xlsx` langsung: Agustus omzet Rp 7.227.000, HPP Rp 2.647.388, bersih Rp 2.816.279 — **persis sama** dengan klaim README dan `ringkasan_bulanan.csv`. |

### 4.2 Side Quest — Dasbor (5/5)

| # | Item | Status | Bukti |
|---|---|---|---|
| 8 | Dasbor interaktif (Streamlit atau teknologi visualisasi lain) | ✅ | Tidak pakai Streamlit, tapi React 19 + Recharts dengan grafik interaktif (tooltip batang, tab agregasi Harian/5 Hari/Mingguan/Bulanan). Sah menurut bunyi item ("teknologi visualisasi lain yang sesuai"). |
| 9 | Indikator bisnis + filter relevan | ✅ | 6 KPI (pemasukan, pengeluaran, saldo, laba kotor, transaksi, cup), pembanding vs periode sebelumnya, filter Hari ini/5 Hari/7 Hari/Bulan ini/rentang bebas. |
| 10 | Pembaruan data via unggahan file atau koneksi sumber data | ⚠️ | Dasbor membaca langsung dari database (koneksi ke sumber data) ✅, tetapi tidak ada fitur unggah file (mis. impor Excel UMKM). Sebagian terpenuhi. |
| 11 | Prioritaskan data primer UMKM | ✅ | Excel asli UMKM dipakai; data dummy diberi label jelas di README, `DATA_DICTIONARY.md`, catatan tiap transaksi ("Data dummy"), dan footer export. |
| 12 | Integrasi dasbor ke aplikasi web tim | ✅ | Dasbor adalah halaman `/dashboard` di aplikasi yang sama, bukan tool terpisah. |

### 4.3 Side Quest — Penyediaan Data untuk Model AI (4/4)

| # | Item | Status | Bukti |
|---|---|---|---|
| 13 | Sepakati kebutuhan/format data dengan Gen AI + label dummy | ✅ | Format harian `date,sales,cups,transactions` dipakai bersama (`scripts/export-training-data.js` ↔ `prepare_data.py`); dummy diberi peringatan eksplisit. |
| 14 | Pelabelan/transformasi/feature engineering | ✅ | `app/features.py`: kalender, lag 1/2/7/14, moving average 7/14, std 7, rata-rata hari sama 4 minggu. |
| 15 | Data dictionary | ✅ | `DATA_DICTIONARY.md` menjelaskan data mentah, olahan, dan turunan (termasuk arti `bep_cup_per_hari`, `margin_aman_%`). |
| 16 | Pembagian data train/test + cegah kebocoran | ✅ | Split berbasis waktu, fitur di-*shift* hanya memakai data sebelum hari target; ada tes khusus anti-leakage di `tests/test_ml.py`. |

### 4.4 Side Quest — Model Prediksi (4/5)

| # | Item | Status | Bukti |
|---|---|---|---|
| 17 | Model classification/regression/forecasting sesuai kebutuhan | ✅ | Regresi deret waktu (omzet & cup harian), endpoint `/predict-sales`. |
| 18 | Feature engineering + evaluasi pengaruhnya | ⚠️ | Pengaruh *hyperparameter tuning* dievaluasi dan ditulis; pengaruh *feature engineering* (ablasi fitur) tidak diukur terpisah. |
| 19 | Uji pada data holdout dengan metrik sesuai | ✅ | Holdout 21 hari, MAE/RMSE/R² per target, plus MAE prediksi rekursif 7 hari. |
| 20 | Bandingkan hasil model + jelaskan keterbatasan | ✅ | Tabel 5 model, alasan baseline dipilih, dan bagian "Keterbatasan" (metrik dari data dummy, belum ada faktor libur/cuaca/promo, error menumpuk pada prediksi rekursif). |
| 21 | Integrasi hasil prediksi ke aplikasi web | ✅ | Kartu "Prediksi penjualan 7 hari" live: total Rp 292.000 / 16 cup, `Model: baseline-weekday-mean`, `MAE ≈ Rp 79.036`. |

---

## 5. Temuan kritis (yang tidak tertangkap checklist, tapi berdampak saat penilaian)

Urut dari paling berdampak.

### P0 — Dashboard live tampil kosong
Data transaksi berhenti di **12 November 2026**, sedangkan hari ini 3 Desember. Akibatnya halaman Dashboard default ("7 Hari" = 27 Nov–3 Des) menampilkan **semua KPI Rp 0**, grafik kosong tanpa empty state, "Menu terlaris: Belum ada penjualan", dan prediksi 7 hari memakai pola yang sudah 3 minggu basi. Asesor yang membuka tautan Vercel akan melihat aplikasi "mati".
Perbaikan cepat: perluas seed sampai hari berjalan (atau ubah default rentang ke "periode terakhir yang ada data"), dan tambah empty state di kartu grafik.

### P0 — Gen AI di produksi tidak aktif
`GET https://coffee-service-ai.vercel.app/` → `{"llm":"fallback-only"}`. Semua respons AI live bertanda `model: "template"`, `is_fallback: true`, dan UI menampilkan label "Mode cadangan". Kode Gemini-nya bagus, tapi klaim "Insight AI" belum terbukti jalan. Cukup pasang `GEMINI_API_KEY` di project Vercel ai-service.

### P1 — "Realtime" sebenarnya polling 15 detik
Ikon sinkronisasi di header bertooltip "Data diperbarui otomatis setiap 15 detik" dan berlabel "Tersinkron otomatis". Socket.IO hanya aktif di Render/lokal. Untuk judul use case "Otomatis dan **Realtime**", ini perlu dijelaskan di README/demo, atau backend dipindah ke Render (yang sudah disiapkan `render.yaml`).

### P1 — Tiga item Gen AI belum ada sama sekali
RAG + vector DB, model intent terlatih, dan integrasi WhatsApp. Ketiganya disebut di Project Plan dan checklist side quest. Setidaknya RAG (ChromaDB/FAISS + embedding) dan intent classifier terlatih (TF-IDF + LogisticRegression sudah cukup) perlu dikejar sebelum Checkpoint 3.

### P1 — Metrik model tidak bisa diklaim
Baseline (rata-rata × faktor hari) mengalahkan RF dan XGBoost karena pola harian data dummy acak. Ini sudah ditulis jujur di README — bagus — tapi artinya belum ada bukti model ML memberi nilai tambah. Perlu data riil atau minimal penjelasan di laporan bahwa pemilihan baseline adalah keputusan berbasis bukti.

### P2 — Kualitas teknis lain
- Tidak ada tes frontend dan tidak ada CI (`.github/` kosong); tes hanya di backend (19 lulus, 9 di-skip karena butuh DB) dan ai-service (21 lulus).
- Hanya 8 commit untuk seluruh proyek — riwayat Git minim, sulit menunjukkan pembagian kerja per anggota.
- Di 390 px, tab agregasi grafik bertumpuk dengan judul kartu; konten bawah tertutup bottom nav (kurang `padding-bottom`).
- Tidak ada bukti mockup/wireframe sebelum pengembangan.
- `paymentMethod` hanya menerima enum huruf besar (`TUNAI`); README tidak menyebut aturan ini, mudah salah saat integrasi manual.

---

## 6. Rekomendasi prioritas sebelum Checkpoint 3 (20 Des 2026)

**Wajib (menutup celah checklist):**
1. Pasang `GEMINI_API_KEY` di Vercel ai-service, lalu uji ulang `/ai/insight` dan `/ai/chat` sampai `is_fallback: false`.
2. Segarkan data demo sampai hari berjalan + ubah default rentang dashboard ke periode yang ada datanya.
3. Bangun RAG minimal: embedding menu/operasional (mis. `text-embedding-004`) + ChromaDB/FAISS, dipakai untuk menjawab pertanyaan operasional.
4. Ganti `intent.py` keyword → model terlatih (TF-IDF + LogisticRegression sudah memenuhi "model terlatih"), laporkan akurasi holdout di README.
5. Integrasi WhatsApp Cloud API (webhook → intent → balasan) atau, bila waktu tidak cukup, nyatakan eksplisit di README bahwa fitur tambahan ini tidak dikerjakan beserta alasannya.

**Kuat disarankan:**
6. Lampirkan bukti mockup/wireframe (Figma/PNG) ke README untuk menutup item "mockup sebelum pengembangan".
7. Tambah dokumen kontrak API bertanggal (`docs/api-contract.md` atau `openapi.yaml`) sebagai bukti kesepakatan lintas LP.
8. Perbaiki dua bug responsif di 390 px (overlap tab grafik, padding bawah konten).
9. Tambah 3–5 tes frontend (Vitest + Testing Library) minimal untuk alur simpan transaksi dan validasi keranjang.

**Nice to have:**
10. Model tambahan (mis. klasifikasi sentimen keluhan pelanggan) untuk menutup side quest "model tambahan".
11. Ablasi fitur untuk menunjukkan pengaruh feature engineering terhadap MAE.

---

## 7. Lampiran — bukti teknis

**Backend (vitest, lokal):**
```
Test Files  2 passed (2)
     Tests  19 passed | 9 skipped (28)
```

**AI service (pytest tests/test_api.py, lokal):** `21 passed in 0.21s`

**Endpoint live:**
```
GET  /api/v1/products                          (tanpa token)      -> 401
GET  /api/v1/reports/summary?groupBy=5day      (token kasir)      -> 403
POST /api/v1/transactions  {items: []}         (token kasir)      -> 422 + pesan per field
GET  /api/v1/exports?...format=xlsx            (token owner)      -> 200, 8 sheet:
   Ringkasan, Rekap Harian, Rekap 5 Harian, Rekap Mingguan,
   Rekap Bulanan, Per Menu, Detail Transaksi, Pemasukan & Pengeluaran
POST /api/v1/ai/chat  "Siapa presiden Indonesia sekarang?"
   -> intent: di_luar_konteks, model: guardrail, is_fallback: false
POST /api/v1/ai/insight {2026-11-01..2026-11-12}
   -> "total pemasukan Rp1,7 juta, turun 16,5% … saldo bersih Rp-94 ribu", is_fallback: true
GET  https://coffee-service-ai.vercel.app/     -> {"status":"ok","llm":"fallback-only", …}
GET  https://coffee-service-ai.vercel.app/docs -> 200 (OpenAPI 3.1.0)
```

**Verifikasi angka Excel (openpyxl, independen):**
```
AGUSTUS   omzet 7.227.000  hpp 2.647.388  biaya tetap 1.763.333  -> bersih 2.816.279
SEPTEMBER omzet 4.762.000  hpp 1.741.811  biaya tetap 1.763.333  -> bersih 1.256.856
OKTOBER   omzet 5.421.000  hpp 1.921.988  biaya tetap 1.813.333  -> bersih 1.685.679
NOVEMBER  omzet 1.669.000  hpp   599.734  biaya tetap 1.763.333  -> bersih  -694.067
```
Sama persis dengan `data-science/data/processed/ringkasan_bulanan.csv` dan klaim README.

**Catatan transparansi:** untuk menguji alur simpan & void, saya membuat **satu** transaksi uji (TRX-261203-BC8565, 1× Espresso, Rp 10.000) lewat UI lalu langsung membatalkannya dengan alasan "Salah input". Statusnya `VOID`, sehingga tidak dihitung di rekap mana pun (`/reports/daily?date=2026-12-03` → semua 0) — hanya tersisa sebagai jejak audit. Selain itu tidak ada perubahan lain pada repo maupun database.
