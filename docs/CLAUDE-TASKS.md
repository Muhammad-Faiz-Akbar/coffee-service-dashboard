# Tugas untuk Claude — Coffee Service (A26-CS276)

Dibuat 4 Desember 2026. Dokumen ini untuk dikerjakan oleh Claude (atau anggota tim lain yang memakai Claude Pro), bukan oleh pemilik akun.

Baca `HANDOVER.md` lebih dulu, lalu `docs/SUBMISSION-CHECKLIST.md` untuk konteks kelengkapan.

---

## Status per 4 Desember 2026 — mulai dari sini

Repo ini sudah berjalan dan live. Jangan membangun ulang apa pun.

| Hal | Nilai |
|---|---|
| Aplikasi | https://coffee-service-dashboard.vercel.app |
| Backend | https://coffee-service-api.vercel.app |
| AI service | https://coffee-service-ai.vercel.app (v1.1.0) |
| Pemeriksaan | `./scripts/verify-deployment.sh` → 14 lulus, 0 gagal, 1 peringatan |
| Tes | backend 31 lulus + 14 butuh DB · ai-service 44 lulus · frontend 31 lulus · CI GitHub Actions hijau |
| Rilis | [`v1.0.0`](https://github.com/siddiqmifthahul/coffee-service-dashboard/releases/tag/v1.0.0) (commit `3521093`); rilis hanya ada di repo `siddiqmifthahul`, tidak di fork |

**Dua database, jangan tertukar:**

| | Ref | Dipakai |
|---|---|---|
| Produksi | `fhsmlcsoedenibglzhwq` | Vercel; **sudah berisi data penjualan nyata** 1–4 Des 2026 (36 transaksi, Rp1.171.000) |
| Pengembangan | `qxlvieejukaohvyhbvum` | `backend/.env` — tempat Anda bekerja |

`npm run db:which` menunjukkan Anda sedang di mana. Perintah destruktif di produksi diblokir kecuali `--force-prod`.

### Sudah selesai — jangan dikerjakan ulang

- Gen AI: intent 6 kelas, sentimen, RAG 30 chunk, WhatsApp webhook (kode siap)
- Foto menu: unggah/ganti/hapus, tampil di kasir
- Akun: ubah nama/username/peran, hapus akun demo
- **HPP tidak lagi dikirim ke kasir** (Prioritas 1 di bawah sudah dikerjakan)
- Panduan kasir PDF, pemisahan database, pengaman `db-guard` (menolak `PROD_DB_REF` placeholder)
- Menu diselaraskan dengan struk POS; transaksi asli 1–4 Des diimpor; sisa uji dibersihkan
- Tema warna Biru (logo, default) + Cokelat — `frontend/src/lib/theme.js`
- PWA (bisa dipasang, tetap terbuka offline) — `frontend/public/sw.js`, `frontend/src/lib/pwa.js`

### Yang belum — urutan yang disarankan

1. ~~**Tes frontend** (Vitest) — prioritas 2~~ ✅ 31 tes di `frontend/src/lib/__tests__/` (termasuk tema dan PWA)
2. ~~**CI GitHub Actions** — prioritas 3~~ ✅ `.github/workflows/ci.yml`
3. ~~**README compliance Playbook** — prioritas 4~~ ✅ kecuali link Google Drive (menunggu prioritas 5, butuh manusia)
4. ~~**Project Brief, slide, naskah video** — prioritas 6 dan 7~~ ✅ draft di `docs/PROJECT-BRIEF-DRAFT.md`, `docs/SLIDE-OUTLINE.md`, `docs/VIDEO-SCRIPT.md` (bagian `[DIISI TIM]` butuh manusia)
5. ~~**Perbaikan tampilan 390px** — prioritas 9~~ ✅ tab grafik Dashboard tidak lagi dobel/meluber; ruang bawah untuk bar keranjang Kasir

Sisa yang **bisa** dikerjakan Claude (jangan dimulai tanpa diminta):
- Rilis `v1.1.0` setelah link model Drive masuk README dan demo UMKM selesai
- Feature-ablation forecasting, tombol impor CSV di aplikasi, index RAG dengan embedding Gemini
- Ganti ikon cangkir generik dengan logo asli bila filenya diberikan

Sisa yang butuh **manusia**: HPP Kopi Coklat & Ice Coklat Cees (estimasi), link Google Drive model, Laporan Kemajuan, mentoring, izin tertulis UMKM, nomor WhatsApp Meta.

### Deadline yang mengikat

| Tanggal | Kewajiban |
|---|---|
| 6 Des 23.59 | Laporan Kemajuan (formulir individu — bukan tugas Claude) |
| 13 Des | Mentoring Advisor via platform Dicoding |
| 20 Des 23.59 | Project Brief + slide + video + ZIP repo + panduan |
| 22 Des 23.59 | Cut-off MA#4 |

### Kalau ragu

Baca `HANDOVER.md` (peta proyek), `docs/SUBMISSION-CHECKLIST.md` (apa yang kurang), lalu kembali ke sini.

---

## Aturan main — baca sebelum menyentuh apa pun

1. **Jangan menambah `scikit-learn` atau `scipy` ke `ai-service/requirements.txt`.** Fungsi Vercel dibatasi 250 MB; paket itu ada di `requirements-ml.txt` khusus training. Melanggarnya = deploy gagal.
2. **Jangan commit `konteks/`.** Isinya data keuangan asli UMKM. Sudah ada di `.gitignore` — jangan dihapus dari situ.
3. **Jangan menulis password, token, atau connection string di dokumen mana pun.** Repo ini publik. Kalau butuh contoh, pakai `<placeholder>`.
4. **Jangan mengubah bentuk respons API tanpa memperbarui frontend di PR yang sama.** Pernah terjadi: laporan jadi "Rp NaN".
5. **Jangan menyentuh angka metrik di README.** Semua angka di sana sudah diukur dan ada keterbatasannya. Kalau mengubah model, ukur ulang dan tulis ulang — jangan mengarang.
6. **Jangan menghapus peringatan "data dummy".** Itu justru bukti kejujuran yang diminta Playbook.

Perintah yang berguna:

```bash
cd backend && npm test                      # 31 lulus, 9 dilewati
cd backend && RUN_DB_TESTS=1 npx vitest run --mode db   # 44 lulus (butuh .env)
cd ai-service && python -m pytest -q        # 44 lulus
cd frontend && npm run build
./scripts/verify-deployment.sh              # cek FE/BE/AI live
```

---

# PRIORITAS 1 — Tutup kebocoran HPP ✅ SUDAH DIKERJAKAN

> **Lewati bagian ini.** Sudah diselesaikan 4 Des 2026 di `backend/src/utils/redact.js`:
> `hpp` tidak dikirim ke KASIR di `GET /products`, dan `hpp`/`grossProfit`/`unitHpp`
> tidak dikirim di `GET /reports/daily`. Ada tes integrasi yang menjaganya.
> Sisanya di bawah dibiarkan sebagai catatan cara kerjanya.

**Kenapa:** di tampilan, HPP dan laba sudah disembunyikan untuk kasir (`isOwner`), tetapi **API tetap mengirimkannya**. Kasir yang membuka DevTools bisa melihat margin. Ini membuat klaim "kasir dibatasi" tidak sepenuhnya benar.

**Risiko: rendah.** Sudah diverifikasi: `/rekap` dan `/produk` adalah rute OwnerOnly di frontend, dan `DailyPage.jsx` sudah membungkus blok HPP dengan `isOwner`. Jadi menutup API tidak akan memunculkan "Rp NaN".

### Yang diubah

**a. `backend/src/routes/products.js` — handler `GET /`**

Saat ini mengembalikan seluruh kolom, termasuk `hpp`. Ubah agar `hpp` hanya ikut bila pemanggil OWNER:

```js
const isOwner = req.user.role === 'OWNER';
const products = rows.map(({ imageData, ...p }) => ({
  ...p,
  ...(isOwner ? {} : { hpp: undefined }),
  hasImage: Boolean(imageData),
}));
```

Perhatikan: `hpp: undefined` akan dibuang oleh `JSON.stringify`. Jangan pakai `delete` pada objek hasil spread kalau tidak yakin — lebih jelas pakai pendekatan di atas.

**b. `backend/src/routes/reports.js` — handler `GET /daily`**

`reportCore.js` menghitung `hpp`, `grossProfit`, dan `unitHpp`. Jangan ubah `reportCore` (dipakai juga oleh export milik OWNER). Cukup bersihkan di lapisan route sebelum dikirim, bila pemanggil bukan OWNER:

- hapus `hpp` dan `grossProfit` dari `data.totals`
- hapus `hpp`, `unitHpp`, dan `grossProfit` dari setiap item di daftar produk
- **pertahankan** `sales`, `income`, `expense`, `net`, `transactions`, `cups`, `avgTicket` — kasir butuh itu

**c. Verifikasi frontend tidak rusak**

- `frontend/src/pages/DailyPage.jsx` — blok HPP sudah di dalam `{isOwner && ...}` ✅
- `frontend/src/pages/ProductsPage.jsx` dan `RecapPage.jsx` — rute OwnerOnly ✅
- `frontend/src/pages/PosPage.jsx` — keranjang hanya memakai `price` ✅

### Kriteria selesai

- [ ] Kasir: `GET /products` **tidak** memuat `hpp` (cek dengan `grep` pada respons JSON)
- [ ] Kasir: `GET /reports/daily` tidak memuat `hpp`, `grossProfit`, `unitHpp`
- [ ] Owner: semua field itu **tetap ada**
- [ ] Dashboard dan halaman Penjualan sebagai kasir tidak menampilkan `Rp NaN` atau kosong
- [ ] `npm test` backend tetap 31 lulus; tambah 2 tes baru untuk dua endpoint di atas
- [ ] `npm run build` frontend sukses

---

# PRIORITAS 2 — Tes frontend (Side Quest)

**Kenapa:** saat ini **nol** tes frontend. Side Quest memberi nilai tambah, dan ini yang paling murah.

**Target:** Vitest + jsdom + `@testing-library/react`. Jangan menguji tampilan yang rumit; uji logika yang kalau salah langsung merusak uang.

### File yang dibuat

`frontend/vitest.config.js`, `frontend/src/test/setup.js`, dan tes di `frontend/src/lib/__tests__/`.

### Yang diuji (pilih minimal 8 asersi)

| Modul | Yang diuji |
|---|---|
| `src/lib/format.js` | `rupiah(0)`, `rupiah(18000)`, `parseNumber('18.000')`, `parseNumber('')`, `num()` |
| `src/lib/api.js` | `errorMessage(err)` untuk error jaringan vs 422 vs 500; `fieldErrors(err)` |
| `src/lib/image.js` | `imageUrlFor({id:1,hasImage:true,imageVersion:...})` mengandung `?v=`; `null` bila `hasImage:false` |

**Jangan** menguji `fileToDataUrl` dengan canvas asli — jsdom tidak punya canvas. Kalau perlu, mock `document.createElement('canvas')`.

### Kriteria selesai

- [ ] `npm test` di `frontend/` menjalankan tes dan lulus
- [ ] Tidak ada perubahan perilaku aplikasi (diff hanya file tes + konfigurasi)
- [ ] `npm run build` tetap sukses

---

# PRIORITAS 3 — CI GitHub Actions

**Kenapa:** Side Quest, dan mencegah anggota tim lain merusak `main` tanpa sadar.

### File: `.github/workflows/ci.yml`

Tiga job, jalan pada `push` ke `main` dan semua `pull_request`:

| Job | Perintah |
|---|---|
| `backend` | `npm ci` → `npx prisma generate` → `npm test` |
| `ai-service` | `pip install -r requirements.txt` → `pytest -q` |
| `frontend` | `npm ci` → `npm run build` |

**Penting:** job backend dan ai-service **tidak boleh** butuh database sungguhan. Tes yang butuh DB sudah dilewati otomatis tanpa `RUN_DB_TESTS=1`. Jangan menambahkan secret apa pun ke CI.

### Kriteria selesai

- [ ] Workflow hijau pada PR
- [ ] Tidak ada secret di file workflow
- [ ] Total waktu < 5 menit

---

# PRIORITAS 4 — Kepatuhan README terhadap Playbook

**Kenapa:** Playbook meminta README memuat hal-hal spesifik. Isinya sudah ada, tetapi tidak diberi judul yang dicari asesor — sehingga bisa dinilai "tidak ada" saat dibaca cepat.

### `ai-service/README.md` — §1

Ubah judul dan tambahkan dua label eksplisit:

```
## 1. Masalah yang diselesaikan model

**Pengguna sasaran:** pemilik Coffee Service (Pak Rahmat Farhan), dibantu 1–2 barista...

**Bagaimana masalah ini ditangani sebelum ada solusi:** rekap manual di Excel sebulan sekali...
```

Jangan mengubah isi faktual. Hanya menambahkan label dan memastikan dua pertanyaan itu dijawab dalam satu paragraf masing-masing.

### `README.md` (root) — bagian baru

Tambahkan bagian **Model Machine Learning** yang memuat:

1. Daftar berkas model dan fungsinya
2. **Link Google Drive** (diisi manusia — lihat Prioritas 5)
3. Cara memuat model: `ai-service/models/` sudah di repo, jadi cukup dijelaskan bahwa model ikut ter-commit dan dimuat saat start

### Kriteria selesai

- [ ] `grep -i "pengguna sasaran"` dan `grep -i "sebelum ada solusi"` menemukan hasil di `ai-service/README.md`
- [ ] `grep -i "drive.google"` menemukan hasil di `README.md`
- [ ] Tabel perbandingan ≥2 model tetap ada dan angkanya tidak berubah

---

# PRIORITAS 5 — Berkas model untuk Google Drive (butuh manusia)

Playbook mewajibkan model diunggah ke Google Drive dan **akun `capstone@student.devacademy.id` diberi akses**.

### Yang diunggah

Seluruh isi `ai-service/models/` (644 KB):

| Berkas | Isi |
|---|---|
| `intent.json` | bobot TF-IDF + regresi logistik, 6 kelas |
| `sentiment.json` | bobot model sentimen |
| `kb_vectors_local.npy` | vektor 30 chunk (2048 dim) |
| `kb_local.faiss` | index FAISS |
| `kb_meta_local.json` | metadata chunk |

### Langkah manusia

1. Buat folder di Google Drive: `Coffee Service - Model A26-CS276`
2. Unggah 5 berkas di atas
3. **Share** → tambahkan `capstone@student.devacademy.id` sebagai **Viewer**
4. Salin link, tempel ke `README.md` pada bagian Model Machine Learning

**Claude tidak bisa melakukan ini** (butuh akun Google). Tugas Claude: setelah link diberikan, pastikan formatnya benar dan tambahkan catatan cara memuat.

---

# PRIORITAS 6 — Draft Project Brief

**Kenapa:** ini dokumen wajib terbesar dan belum ada sama sekali.

**Batasan:** template resminya ada di https://dicoding.id/Asah26-ProjectBriefTemplate (Google Docs, perlu "Make a copy"). Kalau tidak bisa diakses, tulis draft mandiri dengan struktur di bawah, lalu manusia memindahkan isinya ke template.

### File: `docs/PROJECT-BRIEF-DRAFT.md`

Isi minimal:

1. Ringkasan proyek (1 paragraf, bahasa non-teknis)
2. Latar belakang UMKM: siapa, sejak kapan, masalah sebelum ada aplikasi
3. Rumusan masalah prioritas + bukti angka (pakai `docs/PROGRESS-2026-12-04.md` §4)
4. Solusi: 2 fitur utama + AI
5. Arsitektur singkat + tautan live (FE/BE/AI)
6. Peran tiap anggota per learning path
7. Hasil pengembangan: bukti uji (kembalian, laporan cocok Excel)
8. Keterbatasan — **wajib jujur**, salin dari `PROGRESS` §6
9. Rencana 3 bulan berikutnya
10. Lampiran: daftar tangkapan layar yang perlu diambil manusia

**Jangan** menulis klaim dampak bisnis ("omzet naik X%"). Playbook melarang.

### Kriteria selesai

- [x] Semua 10 bagian ada
- [x] Tidak ada klaim dampak yang belum terbukti
- [x] Setiap angka punya rujukan ke dokumen sumbernya

---

# PRIORITAS 7 — Outline slide + naskah video

### `docs/SLIDE-OUTLINE.md`

Playbook mewajibkan 6 poin ini, jadikan 10–12 slide:

1. Latar belakang
2. Alasan/rumusan masalah
3. Perbandingan dengan aplikasi serupa (bisa: Moka POS, Majoo, Olsera, Excel manual) — **jujur soal kelebihan mereka**
4. Hasil pengembangan produk
5. Dokumentasi
6. Rencana implementasi beberapa bulan ke depan

### `docs/VIDEO-SCRIPT.md`

- Total **10 menit**, alokasi per segmen
- Setiap anggota dapat bagian sendiri (Playbook: wajah tiap anggota harus tampil)
- Sertakan skenario demo yang pasti jalan: login → catat 1 transaksi tunai → tunjukkan kembalian → buka rekap → tanya Asisten AI → tunjukkan sumber RAG
- Sertakan kalimat cadangan bila jaringan bermasalah

### Kriteria selesai

- [x] Enam poin wajib slide tercakup
- [x] Naskah video berjumlah 1.300–1.500 kata (≈10 menit bicara) — 1.329 kata naskah utama, 1.438 dengan kalimat cadangan
- [x] Ada pembagian segmen per anggota

---

# PRIORITAS 8 — Panduan penggunaan

**Kenapa:** wajib (Final Deliverable #5), dan bahannya sudah ada — tinggal dirapikan jadi satu dokumen untuk pemilik toko, bukan untuk developer.

### File: `docs/USER-GUIDE.md` → ekspor ke PDF

Sasaran pembaca: **pemilik warung kopi, bukan programmer**. Bahasa Indonesia sederhana, satu aksi per langkah, ada penanda hasil.

Isi minimal: login, catat penjualan, hitung kembalian, batalkan transaksi, catat pengeluaran, lihat rekap, export Excel, tanya Asisten AI, ubah menu, pasang foto menu, kelola akun karyawan.

Sumber: `docs/GO-LIVE-DATA.md`, `docs/ACCOUNTS.md`, dan catatan Obsidian `menu dan foto`.

Ekspor: `pandoc docs/USER-GUIDE.md -o "Panduan Penggunaan - A26-CS276.pdf" --pdf-engine=weasyprint` (atau cetak dari browser). Maks 10 MB.

---

# PRIORITAS 9 — Perbaikan tampilan 390px

Dari audit sebelumnya, dua masalah di layar HP:

1. Tab grafik di Dashboard meluber keluar layar
2. Padding bawah kurang, nav bawah menutupi tombol aksi terakhir

### Kriteria selesai

- [x] Di 390×844 tidak ada scroll horizontal (10 halaman diukur dengan API tiruan lokal)
- [x] Tombol utama di halaman terakhir bisa diklik tanpa tertutup nav (jarak minimum 64 px; Kasir dengan keranjang 1 px → 81 px)
- [x] Tidak ada perubahan pada tampilan desktop (tab grafik di 1280 px tetap satu, lebar sama)

**Penyebab yang ditemukan:** `Segmented` punya kelas bawaan `inline-flex` yang menang atas `hidden`, sehingga tab grafik versi desktop ikut tampil di ponsel (dobel). Bar keranjang Kasir di ponsel menutupi baris transaksi terakhir dan tidak memperhitungkan safe area iPhone.

---

# Yang TIDAK perlu dikerjakan Claude

| Hal | Alasan |
|---|---|
| Mengubah `connection_limit` di Vercel | butuh dashboard |
| Mengunggah model ke Drive | butuh akun Google |
| Mengisi Laporan Kemajuan | formulir individu, jatuh tempo 6 Des |
| Booking mentoring | harus via Dicoding Mentoring Platform |
| Merekam video | butuh wajah anggota |
| Menyambung nomor WhatsApp Meta | butuh akun Meta |
| Memutuskan pindah ke Render | keputusan tim, ada biaya dan risiko |

---

## Urutan pengerjaan yang disarankan

1. **Prioritas 1** (HPP) — 1 jam, risiko rendah, menutup klaim yang salah
2. **Prioritas 4** (README) — 1 jam, langsung menambah kepatuhan
3. **Prioritas 3** (CI) — 1 jam, mencegah kerusakan berikutnya
4. **Prioritas 2** (tes frontend) — 3 jam
5. **Prioritas 8** (panduan) — 2 jam, bahannya sudah ada
6. **Prioritas 6** (Project Brief) — 2 jam
7. **Prioritas 7** (slide + naskah) — 2 jam
8. **Prioritas 9** (390px) — 2 jam

Total ± 14 jam kerja. Bisa dipecah ke beberapa anggota tim.

---

## Cara melaporkan hasil

Untuk setiap tugas, sertakan:

1. File yang berubah (path)
2. Perintah yang dijalankan dan hasilnya (tempel keluaran asli, jangan diringkas)
3. Kalau ada yang tidak selesai: apa yang menghalangi

Jangan menyatakan "selesai" tanpa keluaran tes yang mendukung.
