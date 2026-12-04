# ☕ Coffee Service — Dashboard Rekapan Kasir Otomatis & Realtime

Capstone **Asah 2026 · Tim A26-CS276** untuk UMKM **Coffee Service** (Banda Aceh).

**Masalah:** rekap kasir harian dikerjakan manual di Google Spreadsheet, tidak tersimpan otomatis, sering harus diulang, dan pemilik tidak bisa memantaunya secara realtime.
**Solusi:** web app untuk kasir dan pemilik, dengan fitur:
- Setiap transaksi **tersimpan otomatis (autosave)** ke database online.
- **Rekap harian, 5 harian, mingguan, dan bulanan** terbentuk sendiri.
- **Export ke Excel/CSV** dengan rentang tanggal bebas, siap dibuka di Google Sheets.
- **Insight AI** dan **prediksi penjualan**.

## Arsitektur

```
[ Frontend React (Vite) ] --axios /api/v1--> [ Backend Express + Socket.IO ] --Prisma--> [ Supabase Postgres ]
          ▲   websocket "data:changed"                  │
          └─────────────────────────────────────────────┘
                                                        └--HTTP--> [ AI Service FastAPI ] --> Gemini API
```

| Folder | Isi |
|---|---|
| `frontend/` | React 19 + Vite, Tailwind CSS 4, Axios, TanStack Query, Recharts, Socket.IO client |
| `backend/` | Express (`/api/v1`), Joi (validasi), Prisma ORM (Postgres/Supabase), JWT, Socket.IO, ExcelJS |
| `ai-service/` | FastAPI: `/predict-sales`, `/generate-insight`, `/chat` (Swagger di `/docs`) + pipeline training ML. **Detail model, preprocessing, perbandingan model & uji guardrail: [`ai-service/README.md`](ai-service/README.md)** |
| `data-science/` | Notebook analisis Data Science (wrangling Excel UMKM, pertanyaan bisnis, break-even, rekomendasi), data bersih & data dictionary. **Lihat [`data-science/README.md`](data-science/README.md)** |

Layanan Gen AI **hanya dipanggil dari backend**, tidak langsung dari frontend.

## Fitur

| Fitur | Pengguna | Keterangan |
|---|---|---|
| **Penjualan (kasir)** | Kasir, Pemilik | Ketuk menu → atur qty → pilih Tunai/QRIS/Transfer → Simpan. Ada hitung kembalian. |
| **Autosave + antrean offline** | Kasir | Isi keranjang tersimpan di perangkat. Saat internet putus, transaksi masuk antrean lalu terkirim otomatis begitu online lagi. Pengiriman ulang dibuat idempoten lewat `clientId`, jadi tidak tercatat dobel. |
| **Pemasukan & Pengeluaran** | Kasir, Pemilik | Catat bahan baku, gaji, token listrik, PDAM, sewa, modal, dan lain-lain. |
| **Rekap Harian** | Kasir, Pemilik | Ringkasan pemasukan − pengeluaran = saldo. Tabel per menu dengan format sama seperti Excel UMKM (Qty, HPP, Harga Jual, Pendapatan Kotor). Bisa dicetak. |
| **Rekap Periode** | Pemilik | Tab **Harian / 5 Hari (1–5, 6–10, …) / Mingguan (Sen–Min) / Bulanan**. Klik satu baris untuk melihat rinciannya. |
| **Dashboard realtime** | Pemilik | KPI dengan perbandingan vs periode sebelumnya, grafik pemasukan vs pengeluaran, menu terlaris, pengeluaran per kategori. Data ter-update tanpa refresh. |
| **Export** | Pemilik | Rentang tanggal bebas. Format `.xlsx` (multi-sheet: Ringkasan, Rekap Harian, 5 Harian, Mingguan, Bulanan, Per Menu, Detail Transaksi, Kas) atau `.csv`. |
| **Riwayat & Pembatalan** | Pemilik (kasir: transaksi miliknya, hari yang sama) | Transaksi tidak dihapus permanen. Status diubah menjadi *Dibatalkan* dengan alasan (jejak audit). |
| **Menu & Harga (HPP)** | Pemilik | Snapshot harga disimpan per transaksi, jadi perubahan harga tidak mengubah laporan lama. |
| **Insight AI & Prediksi 7 hari** | Pemilik | Gemini dengan fallback template bila kuota habis atau API key kosong. Saran disusun dengan konteks RAG (definisi HPP, biaya tetap, BEP). |
| **Asisten AI + RAG** | Pemilik | Intent classifier **terlatih** (6 intent, macro F1 0,94 pada data uji) + retrieval 28 chunk pengetahuan (FAISS) + guardrail. Jawaban menampilkan sumber & label sentimen. |
| **Sentimen keluhan** | Pemilik | Keluhan pelanggan ditandai positif/negatif (model 2 kelas, macro F1 0,92) agar bisa diprioritaskan. |
| **Asisten via WhatsApp** | Pemilik | Webhook WhatsApp Cloud API: tanya angka penjualan/menu langsung dari HP, dibatasi hanya nomor pemilik. |
| **Aplikasi terpasang (PWA)** | Kasir, Pemilik | Bisa dipasang ke layar utama HP/laptop dari browser (banner *Pasang aplikasi*; iPhone lewat Safari → *Tambahkan ke Layar Utama*). Tampilan tetap terbuka saat sinyal putus; data API tidak disimpan di cache. |
| **Tema warna** | Kasir, Pemilik | Biru (warna logo, bawaan) atau Cokelat, dipilih per perangkat. |
| **Cetak struk** | Kasir, Pemilik | Struk 58 mm untuk printer thermal Bluetooth (mis. RPP02N) lewat dialog cetak Android + aplikasi RawBT. Pratinjau bisa diberi nama pelanggan/nomor meja, opsi cetak otomatis, cetak ulang dari riwayat. Kepala & kaki struk diatur pemilik. Panduan: [`docs/PANDUAN-CETAK-STRUK.md`](docs/PANDUAN-CETAK-STRUK.md). |
| **Kategori menu** | Pemilik (atur), Kasir (filter) | Pemilik menambah/mengubah kategori beserta warnanya langsung dari dropdown di form menu. Kategori tampil sebagai tag berwarna di daftar menu dan kartu kasir, juga jadi filter di halaman Penjualan. |

### Rumus keuangan
- **Total pemasukan** = penjualan menu + pemasukan lain
- **Saldo bersih** = total pemasukan − total pengeluaran
- **Laba kotor** = penjualan − HPP (mengikuti kolom Excel UMKM)

Validasi dilakukan dengan tes otomatis: data dummy Agustus–Oktober menghasilkan angka yang **sama persis** dengan file `PERHITUNGAN PENDAPTAN CEES-1.xlsx`. Contohnya Agustus: omzet Rp7.227.000, HPP Rp2.647.388, pendapatan bersih Rp2.816.279.

---

## Menjalankan secara lokal

Kebutuhan: Node.js ≥ 20, Python ≥ 3.10, dan akun [Supabase](https://supabase.com) (gratis).

### 1. Database (Supabase)
1. Buat project di Supabase.
2. Klik tombol **Connect → tab ORM** dan salin alamat pooler. Isi **keduanya** dengan **session pooler port 5432**:
   - `DATABASE_URL` = `...pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1` (transaction pooler — wajib untuk serverless; session 5432 mengunci pool 15 klien)
   - `DIRECT_URL` = `...pooler.supabase.com:5432/postgres` (hanya untuk migrasi)
   - `DIRECT_URL` = `...pooler.supabase.com:5432/postgres`
   - Ganti `[YOUR-PASSWORD]` **beserta kurung sikunya** dengan password database.
   - Kenapa bukan port 6543? Hasil uji: transaction pooler ±600 ms/query, session pooler ±100 ms/query. Backend ini server yang terus menyala, jadi session mode lebih cocok.

### 2. Backend
```bash
cd backend
cp .env.example .env          # isi DATABASE_URL, DIRECT_URL, JWT_SECRET
npm install
npx prisma migrate deploy     # buat tabel (atau: npx prisma migrate dev --name init)
npm run db:seed               # akun demo + 18 menu + data dummy Agu–Nov 2026
npm run dev                   # http://localhost:4000
```
Untuk pemakaian nyata tanpa data dummy, jalankan `npm run db:seed -- --no-transactions`.

### 3. AI service
```bash
cd ai-service
python -m venv .venv
.venv\Scripts\activate        # Windows  (macOS/Linux: source .venv/bin/activate)
pip install -r requirements.txt
cp .env.example .env          # isi GEMINI_API_KEY (opsional)
uvicorn app.main:app --reload --port 8000    # Swagger: http://localhost:8000/docs
```

### 4. Frontend
```bash
cd frontend
cp .env.example .env          # VITE_API_URL=http://localhost:4000
npm install
npm run dev                   # http://localhost:5173
```

**Akun:** tidak ada password default di repo ini (repo publik, jadi password tertulis = siapa pun bisa masuk).

Buat akun pemilik pertama:

```bash
cd backend
npm run user:create-owner -- --username=<nama> --name="<nama lengkap>"
```

Password dibuat acak dan dicetak sekali. Setelah login, pemilik bisa membuat akun karyawan dan mengganti password siapa pun lewat menu **Pengguna**. Panduan: [`docs/ACCOUNTS.md`](docs/ACCOUNTS.md).

### Testing
```bash
cd backend && npm test          # logika rekap + validasi API (tanpa DB)
cd backend && npm run test:db   # integrasi dengan DB (pakai .env; data uji berprefix "test-" dibersihkan otomatis)
cd ai-service && .venv\Scripts\python -m pytest -q
cd frontend && npm test         # format Rupiah, pesan error API, URL foto menu (Vitest)
```

Ketiga perintah tanpa DB di atas juga dijalankan otomatis oleh GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) di setiap pull request dan push ke `main`.

---

## Panduan singkat untuk UMKM

**Kasir — setiap ada pesanan**
1. Buka **Penjualan**, lalu ketuk menu yang dipesan. Ketuk lagi untuk menambah jumlah, atau pakai tombol + / −.
2. Pilih **Tunai / QRIS / Transfer**. Untuk tunai, isi uang diterima agar kembalian dihitung otomatis.
3. Tekan **Simpan Transaksi**. Selesai — data langsung tersimpan dan masuk rekap.
   - Jika muncul *"x data belum terkirim"* di pojok atas, internet sedang putus. Data **aman** di perangkat dan akan terkirim sendiri. Jangan input ulang.
4. Salah input? Tekan ikon 🚫 pada transaksi hari ini, lalu tulis alasannya.

**Kasir — saat ada uang keluar/masuk di luar penjualan**
- Buka **Kas** → pilih *Pengeluaran* atau *Pemasukan lain* → pilih kategori → isi nominal → **Simpan**.

**Pemilik**
- **Dashboard**: pantau pemasukan, pengeluaran, dan saldo secara realtime dari mana saja, termasuk dari HP.
- **Rekap Periode**: pilih tab *5 Hari*, *Mingguan*, atau *Bulanan*. Klik satu baris untuk melihat rinciannya.
- **Export**: pilih tanggal → pilih format → **Download**. Buka di Google Sheets lewat **File → Impor → Upload**.
- **Menu & Harga**: tambah menu baru atau ubah harga/HPP.

---

## Kontrak API (ringkas)

Semua endpoint diawali `/api/v1` dan memakai header `Authorization: Bearer <token>`, kecuali login.
- Respons sukses: `{ "status": "success", "data": … }`
- Respons gagal: `{ "status": "fail", "message": "…", "errors": { field: pesan } }`
- Kode status: 401 (belum login), 403 (bukan haknya), 404, 409, 422 (data tidak valid), 503 (DB tidak terhubung)

| Method | Endpoint | Akses | Fungsi |
|---|---|---|---|
| POST | `/auth/login` | publik | `{username, password}` → `{token, user}` |
| GET | `/auth/me` | login | profil |
| PATCH | `/auth/password` | login | ganti password |
| GET | `/products?includeInactive=` | login | daftar menu |
| POST/PUT/DELETE | `/products[/:id]` | owner | kelola menu (DELETE = nonaktifkan) |
| POST | `/transactions` | login | `{clientId, items:[{productId, qty}], paymentMethod, note?, occurredAt?}` — idempoten |
| GET | `/transactions?from&to&q&status&page&pageSize` | login | riwayat |
| PATCH | `/transactions/:id/void` | owner / kasir pemilik transaksi (hari sama) | `{reason}` |
| GET | `/cash-entries?from&to&type` · `/cash-entries/categories` | login | catatan kas |
| POST/PUT/DELETE | `/cash-entries[/:id]` | login (kasir: miliknya, hari sama) | `{type, category, amount, description?}` |
| GET | `/reports/daily?date=` | login | rekap 1 hari |
| GET | `/reports/summary?from&to&groupBy=day\|5day\|week\|month` | owner | KPI, bucket, menu, kategori |
| GET | `/exports/preview?from&to` · `/exports?from&to&format=xlsx\|csv&include=harian,periode,produk,transaksi,kas&groupBy=` | owner | export |
| POST | `/ai/insight` `{from,to}` · `/ai/forecast` `{horizon}` · `/ai/chat` `{message}` | owner | proxy ke AI service |
| GET | `/ai/history?type=chat` | owner | riwayat AI |
| GET/POST/PATCH | `/users[/:id]` | owner | kelola akun |

Realtime: client Socket.IO terhubung ke URL backend dengan `auth: { token }`. Server mengirim event `data:changed` `{kind, date}` setiap kali ada transaksi, kas, atau menu yang berubah.

### AI service (FastAPI)

| Endpoint | Request | Response |
|---|---|---|
| `POST /predict-sales` | `{history:[{date,sales,cups,transactions}], horizon}` | `{predictions:[{date,sales,cups}], summary, model_name, metrics, is_fallback}` |
| `POST /generate-insight` | ringkasan periode (totals, change_pct, top_products, …) | `{insight, recommendations[], model, is_fallback}` |
| `POST /chat` | `{message, context}` | `{intent, confidence, reply, escalate, model, is_fallback, sources, sentiment}` |
| `POST /analyze-sentiment` | `{text}` | `{label, confidence, probabilities, model, is_fallback}` |
| `POST /rag/search` | `{query, top_k}` | `{provider, results:[{id,title,score}]}` |
| `GET /kb/stats` · `GET /models` | – | status index RAG · metrik model |

**Mengganti / melatih ulang model (tim AI/DS):**
- **Forecasting:** buat `ai-service/models/custom_forecaster.py` berisi fungsi `predict(history, horizon)`, plus `MODEL_NAME` dan `METRICS`. File ini otomatis dipakai; jika error, service kembali ke baseline.
- **Intent & sentimen:** tambah contoh di `ai-service/training/data/*.jsonl`, lalu jalankan `python -m training.train_text_models`. Bobot diekspor ke `models/*.json` (dipakai dengan numpy, tanpa scikit-learn saat serving).
- **RAG:** ubah `ai-service/data/kb/knowledge.json`, lalu `python -m training.build_kb_index` untuk membangun ulang index FAISS.

**Guardrail chatbot:** `ai-service/tests/test_api.py` menguji 10 pertanyaan di luar konteks (politik, cuaca, coding, bola, film, zodiak, bitcoin, terjemahan, puisi, geografi). Kesepuluhnya ditolak dengan sopan. ✅

**Kontrak API lengkap** (endpoint, format request/response, kode error, webhook WhatsApp): [`docs/api-contract.md`](docs/api-contract.md).
**Pindah deployment ke akun Vercel lain** (mis. serah terima ke UMKM): [`docs/DEPLOY-MIGRATION.md`](docs/DEPLOY-MIGRATION.md).
**Cek kesehatan deployment** setelah deploy/migrasi: `./scripts/verify-deployment.sh <fe-url> <be-url> <ai-url>`.
**Mulai pakai data asli** (hapus data dummy, impor transaksi): [`docs/GO-LIVE-DATA.md`](docs/GO-LIVE-DATA.md).
**Laporan progres terakhir:** [`docs/PROGRESS-2026-12-04.md`](docs/PROGRESS-2026-12-04.md).
**Kesiapan submission** (apa yang masih kurang, per tanggal): [`docs/SUBMISSION-CHECKLIST.md`](docs/SUBMISSION-CHECKLIST.md).
**Tugas untuk Claude / anggota lain:** [`docs/CLAUDE-TASKS.md`](docs/CLAUDE-TASKS.md).
**Panduan untuk pemilik toko & barista (cetak):** [`docs/PANDUAN-KASIR.md`](docs/PANDUAN-KASIR.md) · [`PDF`](docs/Panduan%20Kasir%20-%20A26-CS276.pdf).
**Memisahkan database pengembangan dari produksi:** [`docs/STAGING-SETUP.md`](docs/STAGING-SETUP.md).

---

## Deploy (free tier, tanpa kartu kredit)

Ketiga bagian di-deploy sebagai **3 project Vercel** dari repo yang sama, semuanya di region Singapore (`sin1`) agar dekat dengan Supabase.

| Project Vercel | Root Directory | Konfigurasi | Environment Variables |
|---|---|---|---|
| Frontend | `frontend` | preset **Vite**, [`frontend/vercel.json`](frontend/vercel.json) | `VITE_API_URL=https://<backend>.vercel.app`, `VITE_REALTIME=polling` |
| Backend (Express serverless) | `backend` | [`backend/vercel.json`](backend/vercel.json) → `api/index.js` | `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `NODE_ENV=production`, `CORS_ORIGIN=https://<frontend>.vercel.app`, `AI_SERVICE_URL=https://<ai>.vercel.app`, `AI_TIMEOUT_MS=20000` |
| AI service (FastAPI serverless) | `ai-service` | [`ai-service/vercel.json`](ai-service/vercel.json) → `api/index.py` | `GEMINI_API_KEY` (opsional), `GEMINI_MODEL=gemini-2.5-flash` |

**Untuk backend serverless, pakai transaction pooler** Supabase:

`DATABASE_URL=...pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1`

Alasannya, serverless membuka banyak koneksi singkat. `DIRECT_URL` tetap memakai port 5432. Migrasi dijalankan dari lokal dengan `npx prisma migrate deploy`.

**Perbedaan dibanding server biasa:**
- **Realtime:** Socket.IO tidak tersedia di serverless. Dengan `VITE_REALTIME=polling`, dashboard **diperbarui otomatis setiap 15 detik**, dan langsung diperbarui setelah transaksi disimpan dari perangkat yang sama. Header menampilkan "Tersinkron otomatis".
- **ai-service:** hanya memasang `requirements.txt` (tanpa library ML) karena batas ukuran fungsi serverless 250 MB. Baseline forecasting tidak membutuhkan library ML.
- Request pertama setelah lama tidak dipakai bisa lambat beberapa detik (*cold start*). Antrean offline di frontend memastikan transaksi tidak hilang.

**Alternatif server biasa:** [`render.yaml`](render.yaml) (Render Blueprint) men-deploy backend dan ai-service sebagai server yang terus menyala, dengan realtime Socket.IO aktif. Render mewajibkan verifikasi kartu kredit meskipun plan Free.

## Model Machine Learning

Semua model hasil training ada di repo, di folder [`ai-service/models/`](ai-service/models) (±650 KB).

| Berkas | Isi | Dipakai untuk |
|---|---|---|
| `intent.json` | Bobot TF-IDF + regresi logistik, 6 kelas | Menentukan jenis pertanyaan di Asisten AI (`/chat`) |
| `sentiment.json` | Bobot TF-IDF + regresi logistik, 2 kelas | Menandai ulasan/keluhan negatif (`/analyze-sentiment`) |
| `kb_vectors_local.npy` | Vektor 30 chunk basis pengetahuan (2048 dimensi) | Pencarian RAG |
| `kb_local.faiss` | Index FAISS dari vektor di atas | Pencarian RAG (opsional, ada cadangan numpy) |
| `kb_meta_local.json` | Daftar dan isi chunk | Sumber jawaban RAG |

Forecasting penjualan memakai **baseline** (rata-rata × faktor hari), sehingga tidak ada berkas modelnya. Bila `python -m training.train_forecast` menghasilkan model yang lebih baik, berkasnya disimpan sebagai `models/forecast_model.joblib` dan otomatis dipakai. Perbandingan model dan alasannya ada di [`ai-service/README.md`](ai-service/README.md) §3–§6.

**Link Google Drive:** _belum diisi._ Salinan isi `ai-service/models/` akan diunggah ke Google Drive dan dibagikan ke `capstone@student.devacademy.id`.

**Cara memuat model:** tidak perlu langkah tambahan. Berkas model ikut ter-commit dan dibaca ai-service saat start, lewat `ai-service/app/ml/registry.py` (intent dan sentimen) serta `ai-service/app/rag.py` (index RAG). Cek di `GET /` ai-service: `"models": {"intent": true, "sentiment": true}` dan `"rag": {"available": true}`. Untuk melatih ulang, lihat [`ai-service/README.md`](ai-service/README.md) §10.

## Data & sumber
- Menu, HPP, harga jual, qty bulanan, dan biaya operasional berasal dari file UMKM `PERHITUNGAN PENDAPTAN CEES-1.xlsx` (data primer, tanpa identitas pelanggan).
- **Transaksi harian pada seed adalah DATA DUMMY.** Data ini dibangkitkan dengan membagi qty bulanan Excel ke hari-hari dalam bulan itu (generator deterministik di `backend/prisma/seedData.js`). Setiap transaksi diberi catatan *"Data dummy"*. Keterbatasannya: jam dan komposisi per transaksi adalah simulasi, tetapi total bulanan sama dengan Excel.
- Tahun data diasumsikan 2026. Data November parsial dan disebar ke tanggal 1–12.
- **Database produksi sejak 4 Des 2026 berisi transaksi asli** 1–4 Des 2026 yang diimpor dari struk POS (36 transaksi, Rp1.171.000, sama dengan baris Total di Excel struk). Data dummy dan sisa uji sudah dibersihkan dari produksi; data dummy kini hanya dipakai di database pengembangan lewat seed. Dua menu baru dari struk (Kopi Coklat, Ice Coklat Cees) memakai **HPP estimasi** yang masih perlu dikonfirmasi pemilik.
- Library: Express, Prisma, Joi, Socket.IO, ExcelJS, React, Vite, Tailwind CSS, TanStack Query, Recharts, lucide-react, FastAPI, google-genai.
