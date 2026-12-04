# Outline Slide Presentasi — Coffee Service (A26-CS276)

12 slide, ±10 menit, dipakai bersama `docs/VIDEO-SCRIPT.md`. Angka diambil dari `docs/PROJECT-BRIEF-DRAFT.md`; rujukan sumbernya ada di dokumen itu.

Enam poin wajib Playbook dan slide yang menjawabnya:

| Poin wajib | Slide |
|---|---|
| 1. Latar belakang | 2 |
| 2. Alasan / rumusan masalah | 3 |
| 3. Perbandingan dengan aplikasi serupa | 4 |
| 4. Hasil pengembangan produk | 5–9 |
| 5. Dokumentasi | 10 |
| 6. Rencana implementasi beberapa bulan ke depan | 11 |

Aturan isi slide: satu pesan per slide, angka besar sedikit, tanpa paragraf. Penjelasan disampaikan lewat suara.

---

### Slide 1 — Judul

- Dashboard Rekapan Kasir Otomatis & Realtime untuk Coffee Service
- A26-CS276 · Asah 2026 · nama 6 anggota + learning path
- Visual: logo/foto toko (dengan izin) + tangkapan layar dashboard

### Slide 2 — Latar belakang (wajib 1)

- Coffee Service, kedai kopi di Leung Bata, Banda Aceh. Pemilik: Rahmat Farhan.
- Penjualan langsung di kasir. Promosi lewat TikTok dan Instagram.
- Rekap penjualan dibuat manual di Google Spreadsheet, dan laba dihitung di Excel terpisah per bulan.
- Visual: alur lama (kasir → catat → Spreadsheet → rekap ulang → Excel bulanan)

### Slide 3 — Rumusan masalah (wajib 2)

- Kutipan prioritas UMKM: "Rekapan kasir yang perlu dijadikan autosave dan berbasis online."
- Dampak: rekap diulang, pemilik tidak bisa memantau realtime, risiko salah catat.
- Indikator keberhasilan dari UMKM (3 butir).
- Catatan kecil: "Sumber: wawancara 24 Okt 2026".

### Slide 4 — Perbandingan dengan aplikasi serupa (wajib 3)

Tabel jujur. Kelebihan aplikasi lain harus tetap ditulis.

| | Excel/Spreadsheet manual | Moka POS / Majoo / Olsera | Aplikasi kami |
|---|---|---|---|
| Biaya | gratis | berlangganan berbayar *(cek harga terbaru sebelum presentasi)* | gratis selama capstone, hosting tier gratis |
| Kematangan | sudah dikenal kasir | produk matang, dipakai banyak merchant, ada tim dukungan | MVP 4 minggu, belum diuji di toko |
| Fitur kasir | tidak ada | lengkap: printer struk, stok, banyak outlet, integrasi pembayaran | catat penjualan, kembalian, antrean offline; **tanpa** printer struk, stok, dan payment gateway |
| Rekap sesuai format UMKM | ya, karena dibuat sendiri | format bawaan aplikasi | rekap harian mengikuti tabel Excel pemilik |
| Tersimpan otomatis & dipantau dari jauh | tidak | ya | ya (pembaruan otomatis 15 detik) |
| Asisten AI berbahasa Indonesia | tidak | `[cek fitur terbaru tiap produk sebelum presentasi]` | intent, RAG dengan sumber, ringkasan Gemini |

Pesan slide: kami tidak lebih lengkap dari POS komersial. Yang kami tawarkan adalah alat yang meniru cara pemilik menghitung (Excel), tanpa biaya langganan, dengan tambahan asisten AI.

### Slide 5 — Solusi & arsitektur (wajib 4)

- 2 fitur utama: pencatatan kasir autosave · dashboard dan rekap pemilik
- Diagram: React → Express `/api/v1` → Supabase · Express → FastAPI → Gemini
- Tiga tautan live (aplikasi, API, AI `/docs`)

### Slide 6 — Fitur 1: pencatatan kasir (wajib 4)

- Tangkapan layar halaman kasir dengan kembalian Rp36.000 → Rp14.000
- Antrean offline dan anti-dobel (`clientId`)
- Kasir tidak menerima data HPP/laba (403 / field tidak dikirim)

### Slide 7 — Fitur 2: dashboard & rekap (wajib 4)

- Tangkapan layar dashboard + rekap harian per menu
- Bukti angka: Agustus–November cocok dengan Excel (tabel 4 baris)
- Label wajib di slide: "total bulanan = Excel UMKM; rincian harian = data dummy"

### Slide 8 — AI (wajib 4)

- Asisten: 6 intent, pertanyaan di luar topik ditolak, jawaban operasional menyertakan sumber RAG
- Ringkasan AI Gemini 2.5 Flash, dengan fallback template bila kuota habis
- Prediksi 7 hari: baseline mengalahkan RF/XGBoost (MAE Rp48.600 vs Rp54.202 / Rp54.261)

### Slide 9 — Pengujian & keterbatasan (wajib 4)

- Tes otomatis: backend 31 (+9 dengan DB), AI 44, frontend 22, semuanya dijalankan CI
- Pemeriksaan deployment 17/17
- Keterbatasan (singkat): forecasting belum bisa diklaim, metrik intent CV 0,76 vs holdout 0,94, data harian dummy, WhatsApp belum end-to-end

### Slide 10 — Dokumentasi (wajib 5)

- README (setup, API, model ML), Swagger AI, kontrak API (`docs/api-contract.md`)
- Panduan Kasir PDF + Panduan Penggunaan
- Repo GitHub + CI hijau
- Visual: kolase sampul dokumen

### Slide 11 — Rencana 3 bulan (wajib 6)

- Jan: go-live data asli bersama pemilik
- Feb: WhatsApp tersambung + ukur waktu rekap sebelum/sesudah
- Mar: latih ulang forecasting dengan data asli, pasang hanya bila mengalahkan baseline
- Catatan: adopsi bersifat opsional bagi UMKM

### Slide 12 — Penutup

- Terima kasih kepada Coffee Service dan Advisor
- Tautan aplikasi + QR code
- Foto tim

---

**Larangan di slide:** klaim dampak bisnis dalam angka ("omzet naik X%", "hemat X jam") selama belum diukur bersama UMKM, password/akun demo, dan nomor HP PIC.
