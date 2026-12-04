# Kontrak API — Coffee Service

**Versi:** 1.1 · **Tanggal:** 4 Desember 2026
**Pihak:** Full-Stack (Web) ↔ Gen AI ↔ Data Science
**Status:** berlaku untuk implementasi saat ini. Setiap perubahan breaking wajib menaikkan versi dan dicatat di bagian *Riwayat Perubahan*.

> Catatan kejujuran: dokumen ini disusun **setelah** kode awal berjalan, bukan sebelum baris pertama ditulis. Isinya merangkum kontrak yang benar-benar dipakai saat ini (diambil dari kode + Swagger), supaya tim punya satu rujukan tertulis. Untuk pekerjaan berikutnya, dokumen ini dipakai sebagai acuan sebelum implementasi.

---

## 1. Gambaran arsitektur

```
Frontend (React/Vite)  --Axios-->  Backend Express  --HTTP-->  AI Service (FastAPI)
        |                                |                          |
        |                                +--> PostgreSQL (Prisma)   +--> Gemini API (opsional)
        |                                |                          +--> Vector index (FAISS/numpy)
        |                                +<-- Webhook WhatsApp <---- Meta Cloud API
        +-- Socket.IO / polling 15s -----+
```

- Frontend **tidak pernah** memanggil AI Service langsung. Semua lewat Backend.
- AI Service tidak menyimpan data transaksi; seluruh data bisnis dikirim Backend sebagai `context`.

---

## 2. Konvensi umum

### 2.1 Base URL

| Lingkungan | Frontend | Backend | AI Service |
|---|---|---|---|
| Lokal | `http://localhost:5173` | `http://localhost:4000` | `http://localhost:8000` |
| Produksi | `https://coffee-service-dashboard.vercel.app` | `https://coffee-service-api.vercel.app` | `https://coffee-service-ai.vercel.app` |

### 2.2 Format respons

Sukses:
```json
{ "status": "success", "data": { } }
```

Gagal:
```json
{ "status": "fail", "message": "Pesan untuk pengguna", "errors": { "field": "penjelasan" } }
```

### 2.3 Kode status & arti

| Kode | Arti | Contoh pemicu |
|---|---|---|
| 200 | OK | baca data, AI membalas (termasuk mode cadangan) |
| 201 | Dibuat | transaksi/kas/menu/pengguna baru tersimpan |
| 400 | Body bukan JSON valid | `Content-Type: application/json` tapi body rusak |
| 401 | Belum/tidak terautentikasi | token tidak ada, kedaluwarsa, atau password salah |
| 403 | Tidak punya hak | kasir membuka `/reports/summary`, `/exports`, `/users`, `/ai/*` |
| 404 | Data/endpoint tidak ada | id transaksi tidak ditemukan, path salah |
| 409 | Konflik | username sudah dipakai |
| 422 | Validasi gagal | field kosong, `qty: 0`, `horizon: 99`, format tanggal salah |
| 503 | Dependensi mati | database tidak bisa dihubungi |
| 500 | Kesalahan tak terduga | bug server |

Semua pesan `message` dan `errors` berbahasa Indonesia karena dibaca langsung oleh kasir/pemilik.

### 2.4 Autentikasi

`Authorization: Bearer <JWT>` untuk seluruh endpoint `/api/v1/*` kecuali `/auth/login` dan `/health`.
Token berlaku 7 hari (`JWT_EXPIRES_IN`). Payload: `{ id, role }` dengan `role` = `OWNER` | `KASIR`.

### 2.5 Zona waktu & tanggal

- Semua tanggal berupa string `YYYY-MM-DD` dalam **WIB (UTC+7)**.
- Timestamp di respons berupa ISO-8601 UTC.
- Agregasi harian mengikuti batas hari WIB, bukan UTC.

---

## 3. Endpoint Backend (`/api/v1`)

### 3.1 Auth

| Metode | Path | Akses | Body | Respons |
|---|---|---|---|---|
| POST | `/auth/login` | publik | `{username, password}` | `{token, user}` |
| GET | `/auth/me` | semua | — | `{user}` |
| PATCH | `/auth/password` | semua | `{currentPassword, newPassword}` | `{message}` |

### 3.2 Produk / menu

| Metode | Path | Akses | Catatan |
|---|---|---|---|
| GET | `/products` | semua (login) | daftar menu + `price`, `hpp`, `hasImage`, `imageVersion`, `categoryId`, `category: {id, name, color, sortOrder}` |
| POST | `/products` | OWNER | `{name, categoryId, price, hpp, isActive?, sortOrder?}` — `categoryId` harus ada, bila tidak 422 |
| PUT | `/products/:id` | OWNER | ubah nama/kategori/harga/HPP/status aktif (body lengkap) |
| DELETE | `/products/:id` | OWNER | nonaktifkan (bukan hapus permanen) |
| GET | `/products/:id/image` | **publik** | byte foto menu. Tanpa token karena `<img src>` tidak bisa mengirim header |
| POST | `/products/:id/image` | OWNER | `{dataUrl}` JPEG/PNG/WebP, maks 500 KB setelah decode |
| DELETE | `/products/:id/image` | OWNER | hapus foto |

### 3.2a Kategori menu

| Metode | Path | Akses | Catatan |
|---|---|---|---|
| GET | `/categories` | semua (login) | `{id, name, color, sortOrder, productCount}`, urut `sortOrder` lalu nama |
| POST | `/categories` | OWNER | `{name (2–30), color: "#rrggbb", sortOrder?}`; tanpa `sortOrder` ditaruh paling akhir |
| PUT | `/categories/:id` | OWNER | ubah nama/warna (body lengkap) |
| DELETE | `/categories/:id` | OWNER | hanya bila tidak dipakai menu; bila dipakai → **409** |

- Nama unik tanpa membedakan huruf besar/kecil (`Kopi` = `kopi`) → **409** dengan `errors.name`.
- Warna disimpan huruf kecil. Frontend memilih teks putih/gelap otomatis sesuai kontras.
- Sebelum 5 Des 2026 kategori berupa enum `KOPI | NON_KOPI | TAMBAHAN`. Migrasi `20261205000000_product_categories` mengubahnya menjadi baris `Kopi`, `Non-Kopi`, `Tambahan`. Kolom enum lama (`Product.category`) masih ada di database tetapi tidak dipakai dan tidak dikirim ke klien.

**Catatan `hpp`:** `hpp` **hanya** dikirim ke pemanggil dengan peran OWNER. Untuk KASIR, `hpp` tidak ada di respons `GET /products` dan tidak ada `hpp`/`grossProfit`/`unitHpp` di `GET /reports/daily`. Angka yang kasir butuhkan (harga jual, penjualan, pengeluaran, saldo, jumlah transaksi, cup, rata-rata, metode bayar) tetap dikirim.

**Catatan foto menu:**

- Disimpan sebagai data URL base64 di kolom `Product.imageData`, jadi tidak perlu layanan penyimpanan tambahan.
- `imageData` **tidak pernah** ikut di `GET /products` (bisa ratusan KB per menu). Klien hanya menerima `hasImage: true`, lalu memuat `/products/:id/image?v=<imageVersion>`.
- Endpoint gambar mengirim `Cache-Control: public, max-age=604800`; ganti `?v=` agar cache browser ter-refresh setelah foto diganti.
- Ukuran maksimum 500 KB setelah decode; frontend memperkecil ke sisi terpanjang 900 px dan menurunkan kualitas JPEG bertahap sampai masuk batas.
- Batas body JSON global dinaikkan ke 1 MB untuk mengakomodasi data URL (endpoint lain tetap divalidasi per-field).

### 3.3 Transaksi

| Metode | Path | Akses | Catatan |
|---|---|---|---|
| POST | `/transactions` | KASIR, OWNER | body `{clientId, items:[{productId, qty}], paymentMethod, note?, occurredAt?}` |
| GET | `/transactions` | semua | filter `from`, `to`, `page`, `pageSize` |
| PATCH | `/transactions/:id/void` | OWNER | `{reason}` — salah satu: `Salah input`, `Pelanggan batal`, `Pesanan dobel` |

**Idempotensi:** `clientId` (min 8 karakter, unik) membuat pengiriman ulang aman. Bila `clientId` sudah ada, server membalas **200** dengan `{duplicate: true}` dan data lama, bukan membuat transaksi baru. Ini yang membuat mode offline + antrean kirim ulang bekerja.

**`paymentMethod`:** enum huruf besar — `TUNAI`, `QRIS`, `TRANSFER`.

### 3.3a Pengaturan struk

| Metode | Path | Akses | Catatan |
|---|---|---|---|
| GET | `/settings/receipt` | semua (login) | `{storeName, address, phone, footer, showLogo, logo}`; `logo` = data URL PNG hitam-putih (maks ±110 KB) atau `null` untuk logo bawaan; nilai bawaan bila belum pernah diatur |
| PUT | `/settings/receipt` | OWNER | body lengkap; `storeName` 2–32 karakter (muat di kertas 58 mm) |

`POST /transactions` menerima `paidAmount` (opsional, uang diterima). Nilainya hanya disimpan bila metode **TUNAI** dan tidak kurang dari total; selain itu `null`. Semua respons transaksi memuat `paidAmount` supaya kembalian tampil saat struk dicetak ulang.

### 3.4 Kas (pemasukan/pengeluaran lain)

| Metode | Path | Akses | Body |
|---|---|---|---|
| GET | `/cash-entries` | semua | filter `from`, `to` |
| GET | `/cash-entries/categories` | semua | daftar kategori yang pernah dipakai |
| POST | `/cash-entries` | semua | `{clientId, type: PEMASUKAN\|PENGELUARAN, category, amount, description?, occurredAt?}` |
| PUT | `/cash-entries/:id` | OWNER | koreksi entri kas |
| DELETE | `/cash-entries/:id` | OWNER | — |

### 3.5 Laporan

| Metode | Path | Akses | Catatan |
|---|---|---|---|
| GET | `/reports/daily?date=` | semua | total + rincian menu + metode bayar satu hari |
| GET | `/reports/summary?from=&to=&groupBy=` | OWNER | `groupBy` = `day` \| `5day` \| `week` \| `month` |

Bentuk `totals`: `sales, hpp, otherIncome, expense, transactions, cups, income, net, grossProfit, avgTicket`.
Definisi: `income = sales + otherIncome`, `net = income − expense`, `grossProfit = sales − hpp`.

### 3.6 Export

| Metode | Path | Akses | Catatan |
|---|---|---|---|
| GET | `/exports/preview?from=&to=` | OWNER | jumlah baris per jenis data |
| GET | `/exports?from=&to=&format=xlsx\|csv&include=` | OWNER | `include` = `harian,lima_harian,mingguan,bulanan,menu,transaksi,kas` |

`format=csv` hanya boleh satu `include` (selain itu 422). `xlsx` selalu menyertakan sheet **Ringkasan**.

### 3.7 Pengguna

| Metode | Path | Akses | Catatan |
|---|---|---|---|
| GET | `/users` | OWNER | — |
| POST | `/users` | OWNER | `{name, username, password, role}` |
| PATCH | `/users/:id` | OWNER | ubah `name`/`role`/`active`, dan `password` untuk reset sandi kasir |

### 3.8 AI (proxy ke AI Service)

| Metode | Path | Akses | Body | Catatan |
|---|---|---|---|---|
| POST | `/ai/insight` | OWNER | `{from, to}` | ringkasan periode + saran |
| POST | `/ai/forecast` | OWNER | `{horizon}` (1–14) | prediksi omzet & cup |
| POST | `/ai/chat` | OWNER | `{message}` (1–500 char) | jawaban asisten + `intent`, `sources`, `sentiment` |
| GET | `/ai/history?type=&limit=` | OWNER | — | riwayat dari tabel `AiLog` |

**Kontrak penting:** AI Service yang mati **tidak boleh** membuat endpoint gagal. Backend selalu membalas 200 dengan `data.available = false` dan `message` yang jelas.

---

## 4. Endpoint AI Service (FastAPI)

Swagger interaktif: `GET /docs` · OpenAPI: `GET /openapi.json`

| Metode | Path | Body | Respons inti |
|---|---|---|---|
| GET | `/` | — | `{status, llm, intents, models, rag}` |
| GET | `/models` | — | metrik model intent & sentimen |
| POST | `/predict-sales` | `{history:[{date,sales,cups,transactions}], horizon}` | `{predictions, summary, model_name, metrics, is_fallback}` |
| POST | `/generate-insight` | `{period, totals, previous_totals?, change_pct?, top_products?, least_products?, expense_by_category?, payments?}` | `{insight, recommendations, model, is_fallback}` |
| POST | `/chat` | `{message, context}` | `{intent, confidence, reply, escalate, model, is_fallback, sources, sentiment}` |
| POST | `/analyze-sentiment` | `{text}` | `{label, confidence, probabilities, model, is_fallback}` |
| POST | `/rag/search` | `{query, top_k}` | `{provider, results:[{id,title,score}]}` |
| GET | `/kb/stats` | — | `{available, provider, dim, chunks, kb_version, index}` |

**`context` untuk `/chat`** (dikirim Backend):
```json
{
  "today": { "date": "2026-12-04", "totals": {...}, "top_products": [...], "expense_by_category": [...] },
  "this_month": { "totals": {...}, "top_products": [...], "expense_by_category": [...] },
  "menu": [ { "name": "Ice Sanger Cees", "price": 18000, "category": "Kopi" } ]
}
```

**`intent` yang mungkin:** `tanya_penjualan`, `tanya_produk`, `minta_saran`, `keluhan`, `tanya_operasional`, `di_luar_konteks`.

**Nilai `model`:** `gemini-2.5-flash` (LLM aktif), `template` (mode cadangan), `guardrail` (ditolak sebelum LLM).

---

## 5. Webhook WhatsApp (`/webhook/whatsapp`, di Backend)

| Metode | Path | Autentikasi | Catatan |
|---|---|---|---|
| GET | `/webhook/whatsapp` | `hub.verify_token` = `WA_VERIFY_TOKEN` | balas `hub.challenge` (200) atau 403 |
| POST | `/webhook/whatsapp` | header `X-Hub-Signature-256` = HMAC-SHA256 body dengan `WA_APP_SECRET` | selalu 200 cepat; 401 bila signature salah |

Perilaku POST:
1. Verifikasi signature → tolak 401 bila tidak cocok.
2. Ambil pesan teks dari payload; abaikan pesan yang tidak punya teks.
3. Buang duplikat berdasarkan `message.id` (Meta bisa mengirim ulang).
4. Bila pengirim bukan `WA_OWNER_PHONE` → balas pesan sopan bahwa nomor ini untuk pemilik.
5. Selain itu → susun konteks data toko, panggil AI Service `/chat`, kirim balasan teks.

---

## 6. Kontrak dengan Data Science

| Item | Kesepakatan |
|---|---|
| Format data latih | CSV harian `date,sales,cups,transactions` (WIB) |
| Sumber | `backend/scripts/export-training-data.js` → `ai-service/data/processed/daily_sales.csv` |
| Label dummy | setiap baris dummy wajib ditandai di kolom catatan; agregat bulanan harus sama dengan Excel UMKM |
| Zona waktu | WIB (UTC+7), batas hari 00:00 WIB |
| Data uji | 21 hari terakhir dipisahkan, tidak dipakai untuk tuning |

---

## 7. Riwayat perubahan

| Versi | Tanggal | Perubahan |
|---|---|---|
| 1.4 | 2026-12-06 | Cetak struk: `/settings/receipt`, `paidAmount` pada transaksi |
| 1.3 | 2026-12-05 | Kategori menu diatur pemilik (`/categories`, nama + warna); produk memakai `categoryId` |
| 1.2 | 2026-12-04 | Foto menu (`GET/POST/DELETE /products/:id/image`), `hasImage` di daftar produk, koreksi catatan `hpp` |
| 1.1 | 2026-12-03 | RAG, sentimen, intent 6 kelas, webhook WhatsApp |

| Versi | Tanggal | Perubahan |
|---|---|---|
| 1.0 | 13 Nov 2026 | Kontrak awal: auth, produk, transaksi, kas, laporan, export, AI proxy |
| 1.1 | 4 Des 2026 | Tambah: `/analyze-sentiment`, `/rag/search`, `/kb/stats`, `/models`, webhook WhatsApp; `sources` & `sentiment` pada respons `/chat`; intent `tanya_operasional` |
