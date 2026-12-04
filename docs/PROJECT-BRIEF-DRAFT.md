# Draft Project Brief — Coffee Service (A26-CS276)

> **Status:** draft untuk dipindahkan ke template resmi (https://dicoding.id/Asah26-ProjectBriefTemplate, "Make a copy").
> Setiap angka diberi rujukan ke dokumen sumbernya. Bagian bertanda `[DIISI TIM]` belum bisa diisi dari repo.
> Tenggat pengumpulan: **20 Desember 2026, 23.59**.

| | |
|---|---|
| ID tim | A26-CS276 |
| Nama UMKM | Coffee Service — Kuliner & Minuman, Banda Aceh |
| Judul use case | Dashboard Rekapan Kasir Penjualan Otomatis dan Realtime untuk Coffee Service |
| PIC UMKM | Rahmat Farhan (pemilik) |

Sumber yang dirujuk:

- **[PP]** `[Asah 2026] Project Plan - A26-CS276.pdf`
- **[INT]** `hasil interview coffe service.pdf` (wawancara 24 Oktober 2026)
- **[PRG]** `docs/PROGRESS-2026-12-04.md`
- **[AIR]** `ai-service/README.md`
- **[RD]** `README.md`
- **[CHK]** `docs/SUBMISSION-CHECKLIST.md`

---

## 1. Ringkasan proyek

Coffee Service adalah kedai kopi di Banda Aceh yang selama ini merekap penjualan kasir di Google Spreadsheet. Rekap itu tidak tersimpan otomatis, sehingga sering harus diulang, dan pemilik tidak bisa melihat penjualan hari itu dari luar toko. Tim membangun aplikasi web yang dibuka dari HP atau laptop. Kasir mencatat setiap penjualan dan pengeluaran, data langsung tersimpan di database online, dan pemilik bisa melihat rekap harian, mingguan, dan bulanan kapan saja. Aplikasi juga memiliki asisten AI yang menjawab pertanyaan seputar penjualan dan operasional toko, ringkasan otomatis, serta perkiraan penjualan 7 hari ke depan. Perkiraan ini masih sederhana karena data asli belum cukup banyak.

## 2. Latar belakang UMKM

- **Siapa:** Coffee Service, kedai kopi di Kecamatan Leung Bata, Kota Banda Aceh. Pemilik sekaligus narasumber: Rahmat Farhan. [INT]
- **Produk:** minuman berbasis kopi dan variasi minuman lain. Pelanggan dari semua kalangan. [INT]
- **Kanal penjualan:** toko fisik, dengan promosi lewat TikTok dan Instagram. Pesanan dan pembayaran dilakukan langsung di kasir. [INT]
- **Menu:** 18 menu dengan HPP dan harga jual dari file perhitungan pendapatan milik UMKM (`backend/prisma/seedData.js`).
- **Sejak kapan berdiri:** `[DIISI TIM — tanyakan ke PIC; tidak tercatat di dokumen interview]`
- **Cara kerja sebelum aplikasi:**
  - Penjualan direkap manual di Google Spreadsheet. [INT]
  - Rekap tidak tersimpan otomatis, sehingga kasir atau pemilik harus merekap ulang. [INT]
  - Pemilik tidak bisa memeriksa penjualan secara realtime. [INT]
  - Perhitungan pendapatan (HPP, harga jual, gaji, listrik, air, sewa) dibuat terpisah di file Excel per bulan. [AIR §1]

## 3. Rumusan masalah prioritas

**Masalah yang dipilih UMKM sebagai prioritas:** "Rekapan kasir yang perlu dijadikan autosave dan berbasis online." [INT §6]

**Dampak yang disampaikan UMKM:** [INT §5]

1. Rekap harus diulang secara offline/manual.
2. Pemilik tidak bisa memeriksa data penjualan secara realtime.
3. Waktu kerja terbuang, dan ada risiko salah catat pada rekap keuangan harian.

**Indikator keberhasilan dari UMKM:** [INT, Ringkasan]

1. Waktu untuk rekap manual berkurang.
2. Data penjualan harian tersimpan otomatis tanpa risiko hilang.
3. Pemilik dapat memantau laporan keuangan dan transaksi secara realtime kapan saja.

**Bukti angka (data Excel UMKM yang dimasukkan ke aplikasi):** [PRG §4]

| Bulan 2026 | Omzet | HPP |
|---|---|---|
| Agustus | Rp7.227.000 | Rp2.647.388 |
| September | Rp4.762.000 | Rp1.741.811 |
| Oktober | Rp5.421.000 | Rp1.921.988 |
| November | Rp1.669.000 | Rp599.734 |

Total omzet 4 bulan Rp19.079.000 dari 852 transaksi.

> ⚠️ **Wajib disebut:** total per bulan sama dengan Excel UMKM, tetapi **rincian per transaksi dan per hari adalah data dummy**. Data itu dibangkitkan dengan membagi jumlah terjual bulanan dari Excel ke hari-hari dalam bulan tersebut. Angka ini membuktikan rumus rekap aplikasi cocok dengan Excel. Angka ini **bukan** catatan transaksi asli harian.

Angka waktu yang dihabiskan untuk rekap manual **belum diukur**. `[DIISI TIM bila PIC bersedia memberi perkiraan, mis. "± X menit per hari"; jika tidak ada, biarkan tanpa angka]`

## 4. Solusi

Dua fitur utama sesuai Project Plan, ditambah AI. [PP §B]

**Fitur utama 1 — Pencatatan kasir dengan autosave**

- Kasir memilih menu, mengatur jumlah, memilih metode bayar (tunai/QRIS/transfer), lalu menyimpan.
- Untuk pembayaran tunai, kembalian dihitung otomatis.
- Isi keranjang tersimpan di perangkat sehingga tidak hilang bila halaman tertutup.
- Bila internet putus, transaksi masuk antrean dan dikirim ulang otomatis. Transaksi yang sama tidak tercatat dua kali.
- Pemasukan lain dan pengeluaran (bahan baku, gaji, listrik, PDAM, sewa) dicatat di halaman Kas.
- Kasir tidak bisa melihat HPP dan laba. Data tersebut tidak dikirim server ke akun kasir. [PRG §3.5]

**Fitur utama 2 — Dashboard dan rekap untuk pemilik**

- Ringkasan pemasukan, pengeluaran, saldo, laba kotor, jumlah transaksi, dan cup terjual, beserta perbandingan dengan periode sebelumnya.
- Rekap harian, 5 harian, mingguan, dan bulanan. Rekap harian berbentuk tabel per menu yang sama dengan format Excel UMKM.
- Export ke Excel (.xlsx) atau CSV dengan rentang tanggal bebas, bisa dibuka di Google Sheets.
- Kelola menu (harga, HPP, foto) dan akun karyawan.
- Pembaruan otomatis setiap 15 detik di versi live. [RD, bagian Deploy]

**AI**

| Komponen | Fungsi | Status |
|---|---|---|
| Ringkasan AI (Gemini 2.5 Flash) | Menulis ringkasan dan saran dari angka rekap. Bila kuota habis, ringkasan dibuat dari template. | aktif [PRG §2] |
| Asisten AI + klasifikasi intent | Mengenali 6 jenis pertanyaan. Pertanyaan di luar topik toko ditolak dengan sopan. | aktif [PRG §3.1] |
| RAG (30 potongan pengetahuan operasional) | Menjawab pertanyaan operasional dan menampilkan sumber jawabannya | aktif [PRG §2] |
| Analisis sentimen | Memisahkan ulasan positif dan negatif | aktif [PRG §3.1] |
| Prediksi penjualan 7 hari | Baseline rata-rata 4 minggu × faktor hari | aktif, akurasi terbatas (lihat §8) [AIR §3] |
| Chatbot WhatsApp | Menjawab pertanyaan lewat WhatsApp | kode siap, **belum tersambung ke nomor Meta** [PRG §3.3] |

## 5. Arsitektur singkat

```
[ Frontend React + Vite ] --HTTPS /api/v1--> [ Backend Express ] --Prisma--> [ Supabase Postgres ]
                                                    |
                                                    +--> [ AI service FastAPI ] --> Gemini API
                                                                 (intent, sentimen, RAG, prediksi)
```

| Bagian | Tautan live | Teknologi |
|---|---|---|
| Aplikasi | https://coffee-service-dashboard.vercel.app | React 19, Vite, Tailwind CSS 4, TanStack Query, Axios, Recharts |
| Backend | https://coffee-service-api.vercel.app | Express, Joi, Prisma 6, JWT |
| AI service | https://coffee-service-ai.vercel.app (Swagger: `/docs`) | FastAPI, numpy, Gemini API |
| Database | Supabase Postgres (region Tokyo) | — |
| Kode | `[DIISI TIM — tautan repo GitHub yang dikumpulkan]` | — |

Keputusan teknis yang perlu dijelaskan:

- **Model tidak memakai scikit-learn saat dijalankan.** Bobot model diekspor ke JSON dan dihitung dengan numpy, karena fungsi Vercel dibatasi 250 MB. Prediksi numpy identik dengan scikit-learn pada 78/78 data uji. [PRG §3.2]
- **Realtime memakai polling 15 detik, bukan Socket.IO,** karena Vercel serverless tidak mendukung koneksi yang terus menyala. Opsi Render tersedia di `render.yaml`. [RD]

## 6. Peran tiap anggota

Pembagian di bawah ini mengikuti Project Plan. [PP §B, §C]

| Anggota | Learning path | Tanggung jawab di Project Plan |
|---|---|---|
| Westindo Lie | Full-Stack Web | Pencatatan transaksi kasir (autosave), integrasi REST API, validasi input |
| Novendy Farhanudin | Full-Stack Web | Pencatatan transaksi kasir (autosave), integrasi WhatsApp, validasi input |
| Fayyadh Tajuzzaman | Data Science | Dashboard pemantauan dan visualisasi laporan, penyediaan data |
| Firas Razin Fauzani | Data Science | Dashboard pemantauan dan visualisasi laporan, penyediaan data |
| Muhammad Faiz Akbar | AI Engineer | Model forecasting, fitur AI generatif (insight, intent, RAG), REST API FastAPI |
| Mifthahul Siddiq | AI Engineer | Model forecasting, fitur AI generatif, chatbot WhatsApp |

> `[DIISI TIM]` Sesuaikan kolom ini dengan kontribusi yang **benar-benar** dikerjakan sebelum dikumpulkan. Asesor dapat membandingkannya dengan riwayat commit. Per 4 Desember 2026, riwayat commit repo baru memuat dua akun (Muhammad-Faiz-Akbar dan siddiqmifthahul). Kontribusi anggota lain yang tidak lewat commit (desain, data, pengujian bersama UMKM, dokumen) sebaiknya disebut beserta buktinya.

## 7. Hasil pengembangan dan bukti uji

**Uji fungsi utama**

| Yang diuji | Hasil | Rujukan |
|---|---|---|
| Hitung kembalian di kasir | total Rp36.000, dibayar Rp50.000 → kembalian Rp14.000 | [CHK], `docs/PANDUAN-KASIR.md` |
| Laporan bulanan dibandingkan dengan Excel UMKM | Agustus–November cocok untuk omzet dan HPP (tabel §3) | [PRG §4] |
| Transaksi dikirim dua kali dengan `clientId` sama | hanya 1 transaksi tersimpan | `backend/tests/api.test.js` (mode database) |
| Jumlah kosong/0 | ditolak dengan pesan 422 yang jelas | `backend/tests/api.test.js` (mode database) |
| Kasir membuka data HPP / pengguna / export | ditolak (403), HPP tidak dikirim | [PRG §3.5] |
| Pemeriksaan deployment FE/BE/AI | 17 lulus, 0 gagal | [PRG §1] |

**Tes otomatis** (dijalankan ulang di GitHub Actions pada setiap push dan PR):

| Bagian | Jumlah tes |
|---|---|
| Backend | 31 lulus + 9 butuh database (45 lulus saat database tersedia) |
| AI service | 44 lulus |
| Frontend | 22 lulus |

**Metrik model** [PRG §3.1, AIR §3]

| Model | Metrik |
|---|---|
| Intent 6 kelas | akurasi 0,9359 · macro F1 0,9382 (78 kalimat uji) |
| Sentimen 2 kelas | macro F1 0,9206 (38 kalimat uji) |
| RAG | hit@1 1,00 (baseline 0,833) |
| Prediksi omzet harian | baseline MAE Rp48.600, mengalahkan Random Forest (Rp54.202) dan XGBoost (Rp54.261) yang sudah di-tuning |

Bacaan yang jujur untuk angka-angka ini ada di §8.

## 8. Keterbatasan

Bagian ini disalin dari [PRG §6] dan wajib disebut saat presentasi.

1. **Metrik forecasting tidak bisa diklaim.** Baseline mengalahkan Random Forest dan XGBoost karena pola harian data dummy diacak dan data latih hanya 55 hari. Model ML akan dipasang otomatis bila nanti mengalahkan baseline dengan data asli.
2. **Metrik intent/sentimen lebih tinggi dari hasil validasi silang.** Holdout 0,94 vs CV 0,76. Data uji kecil (78 dan 38 kalimat) dan ditulis oleh orang yang sama dengan data latih. Angka CV lebih jujur untuk pengguna nyata.
3. **RAG hit@1 = 1,00 tidak bersih.** Tag diperbaiki setelah melihat kegagalan evaluasi. Perkiraan yang jujur: 0,83–1,00.
4. **Augmentasi data menurunkan skor** (0,8486 → 0,8250), sehingga tidak dipakai. Dilaporkan sebagai hasil negatif.
5. **Embedding lokal bersifat leksikal.** Sinonim murni ("murah" vs "terjangkau") belum tentu tertangkap.
6. **WhatsApp belum diuji end-to-end** dengan nomor sungguhan.

Keterbatasan lain dari repo:

7. **Data transaksi harian masih dummy** (lihat §3). Data berhenti 12 November 2026. [PRG §5]
8. **Realtime berupa polling 15 detik,** bukan dorongan instan. [RD]
9. **Belum ada uji coba langsung oleh kasir di toko.** `[DIISI TIM setelah uji coba bersama PIC, Minggu 4 Project Plan]`
10. **Dampak bisnis belum diukur.** Brief ini tidak mengklaim kenaikan omzet atau penghematan waktu dalam angka.

## 9. Rencana 3 bulan berikutnya

Rencana ini bersyarat pada kesediaan UMKM. Adopsi bersifat opsional. [INT, Pembukaan]

| Bulan | Rencana | Tanda selesai |
|---|---|---|
| Januari 2027 | Go-live data: hapus data dummy, cocokkan harga dan HPP dengan pemilik, kasir mulai mencatat transaksi asli (`docs/GO-LIVE-DATA.md`) | Satu bulan transaksi asli tercatat tanpa rekap ulang di Spreadsheet |
| Februari 2027 | Sambungkan nomor WhatsApp Meta. Ukur waktu rekap sebelum vs sesudah bersama pemilik. | Pesan WhatsApp uji terjawab. Ada angka waktu rekap yang diukur, bukan diperkirakan. |
| Maret 2027 | Latih ulang model forecasting dengan 6–8 minggu data asli. Pindah ke server yang mendukung realtime penuh bila dibutuhkan. | Model ML dipasang hanya bila MAE-nya lebih rendah dari baseline pada data asli |

## 10. Lampiran — tangkapan layar yang perlu diambil manusia

Ambil dari aplikasi live dengan akun pemilik dan akun kasir. **Jangan** menampilkan password, token, atau nomor HP.

- [ ] Halaman login
- [ ] Kasir: keranjang berisi 2–3 menu dengan kembalian tampil (contoh Rp36.000 → Rp14.000)
- [ ] Kasir: halaman Kas setelah mencatat satu pengeluaran
- [ ] Pemilik: Dashboard (kartu KPI, grafik, ringkasan AI, prediksi 7 hari)
- [ ] Pemilik: Rekap tab Bulanan + Rekap Harian satu tanggal (tabel per menu)
- [ ] Pemilik: halaman Export + file .xlsx yang dibuka di Google Sheets
- [ ] Asisten AI: satu pertanyaan penjualan, satu pertanyaan operasional dengan sumber RAG, satu pertanyaan di luar topik yang ditolak
- [ ] Swagger AI service (`/docs`)
- [ ] Tampilan di HP (lebar ±390 px)
- [ ] GitHub Actions: tiga job CI hijau
- [ ] Foto kegiatan bersama UMKM (wawancara / uji coba), bila ada izin
- [ ] `[DIISI TIM]` Surat izin/persetujuan UMKM, bila diminta template
