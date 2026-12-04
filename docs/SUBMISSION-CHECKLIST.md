# Kesiapan Submission — Peta Kepatuhan Playbook

Sumber acuan: `konteks/Asah 2026 - Capstone Playbook.pdf` (update 11 Nov 2026) dan
`konteks/[Asah 2026] Mekanisme Mandatory Achievement.pdf` (update 11 Agu 2026).

Dibuat 4 Desember 2026, **diperbarui 4 Desember 2026 malam** (setelah rilis `v1.0.0`). Tanda: ✅ selesai · ⚠️ sebagian · ❌ belum ada · 👤 butuh manusia.

---

## 1. Jawaban singkat: siap hari ini?

**Untuk demo ke UMKM: ya.** Aplikasi live, semua pemeriksaan lulus, alur utama bisa dijalankan dari HP.

**Untuk submission final: belum.** Draf dokumen sudah ada, tetapi semua butuh langkah manusia (template resmi, desain slide, rekaman video, unggah model).

| Lapisan | Kondisi | Sisa pekerjaan |
|---|---|---|
| Produk (MVP live) | **✅ rilis [`v1.0.0`](https://github.com/siddiqmifthahul/coffee-service-dashboard/releases/tag/v1.0.0)** | konfirmasi HPP 2 menu baru, sambungkan WhatsApp, keputusan hosting realtime |
| Dokumen final (5 item) | **draf siap** | Project Brief → template resmi, desain slide, rekam video, link model Drive |
| Milestone administratif | **belum terkonfirmasi** | Laporan Kemajuan (6 Des), mentoring (≤13 Des) |

Perubahan sejak versi pagi:
- Produksi kini berisi **transaksi asli 1–4 Des 2026** dari struk POS (36 transaksi, Rp1.171.000). Data dummy dan sisa uji sudah dibersihkan dari produksi.
- Tes frontend (31), CI GitHub Actions (3 job hijau), README Playbook, perbaikan 390px, tema warna Biru/Cokelat, dan **PWA** (bisa dipasang di HP) sudah masuk `main`.
- Draf Project Brief, outline slide, dan naskah video ada di `docs/`.

---

## 2. Milestone yang jatuh tempo

| Tanggal | Kewajiban | Status | Konsekuensi jika lewat |
|---|---|---|---|
| **4–6 Des 2026, 23.59 WIB** | **Laporan Kemajuan** (formulir individu) | ❌ **BELUM** | Masuk penilaian MA#4 |
| 23 Nov – **13 Des 2026** | **Mentoring Advisor 1×** via Dicoding Mentoring Platform | ⚠️ perlu dipastikan | Sesi di luar platform **tidak dihitung** |
| 19 Nov – **20 Des 2026, 23.59** | Project Brief + seluruh Final Deliverables | ❌ belum | 📄 Tanpa Sertifikat |
| 18–21 Des 2026 | 360 Feedback antar anggota | ❌ belum | MA#4 |
| 24–31 Des 2026 | Final survey oleh PIC UMKM | belum waktunya | MA#4 |
| **22 Des 2026, 23.59** | Cut-off MA#4 (semua target) | — | 📄 Tanpa Sertifikat |

**Yang paling mendesak: Laporan Kemajuan.** Formulirnya individu, bukan perwakilan, dan persentase tim dihitung dari rata-rata jawaban semua anggota. Kalau satu anggota tidak mengisi, angkanya turun.

---

## 3. Main Quest (wajib) — Full-Stack

| Kewajiban Playbook | Status | Bukti |
|---|---|---|
| Menyelesaikan satu masalah UMKM yang jelas, pengguna teridentifikasi | ✅ | pemilik Coffee Service (Pak Rahmat Farhan) |
| Minimal 2 fitur utama | ✅ | kasir/POS + rekap & laba + export |
| Merespons aksi pengguna dengan hasil sesuai input | ✅ | uji kasir: Rp36.000 → kembalian Rp14.000 |
| Umpan balik jelas tiap aksi (berhasil/gagal/proses) | ✅ | toast, validasi per-field, status tombol |
| Mudah dipakai, ada panduan | ⚠️ | `docs/Panduan Kasir - A26-CS276.pdf` ada; pastikan panduan untuk **pemilik** (rekap, export, menu, akun, Asisten AI) ikut tercakup |
| Bisa dibuka di browser termasuk ponsel, tanpa instalasi | ✅ | Vercel, diuji 390×844; kini juga bisa dipasang sebagai PWA (opsional) |

**Larangan yang harus dijaga:**

| Larangan | Status |
|---|---|
| ❌ Tombol tanpa aksi / halaman "segera hadir" | ✅ tidak ada |
| ❌ Membagikan sandi/kunci di berkas publik | ✅ sudah dibereskan (akun demo dihapus, password tidak di dokumentasi) |
| ❌ Data pribadi nyata tanpa izin | ⚠️ **perlu bukti izin tertulis** untuk `konteks/*.xlsx` dan nama pemilik |

---

## 4. Main Quest (wajib) — Gen AI

| Kewajiban Playbook | Status | Bukti |
|---|---|---|
| README menjelaskan masalah + **pengguna sasaran** + **cara ditangani sebelum ada solusi** | ✅ | `ai-service/README.md` §1, dengan judul eksplisit |
| Model dibangun sesuai data dari tim DS | ✅ | intent 6 kelas, sentimen, forecasting |
| Preprocessing sebelum dipakai model | ✅ | `training/prepare_data.py`, tabel tahapan di README §2 |
| Sumber data/library dicantumkan | ✅ | README §2 + `data-science/DATA_DICTIONARY.md` |
| Fitur generatif memakai API proprietary (Gemini) | ✅ | `gemini-2.5-flash` aktif di produksi |
| **Membandingkan ≥2 model/konfigurasi, tabel + alasan pemilihan di README** | ✅ | `ai-service/reports/text_model_comparison.md` + §3 README |
| Serving via FastAPI/Flask yang bisa diakses online | ✅ | FastAPI, v1.1.0, 8 endpoint, live di Vercel |

**Larangan:**

| Larangan | Status |
|---|---|
| ❌ Model siap pakai (TF Hub dll.) sebagai model utama | ✅ model dilatih sendiri (TF-IDF + regresi logistik) |
| ❌ API proprietary sebagai pengganti model sendiri | ✅ Gemini hanya untuk fitur generatif, bukan classifier |
| ❌ AutoML | ✅ tidak dipakai |
| ❌ Fork repo AI orang lain sebagai dasar | ⚠️ repo ini fork dari `siddiqmifthahul` — **itu anggota tim sendiri**, bukan pihak lain; pastikan bisa dijelaskan |

---

## 5. Main Quest (wajib) — Data Science

| Kewajiban Playbook | Status |
|---|---|
| Identifikasi masalah + peran data | ✅ |
| Rumusan pertanyaan bisnis | ✅ |
| Gathering / Assessing / Cleaning terdokumentasi | ✅ `data-science/README.md` |
| Analisis + penjelasan proses & hasil | ✅ notebook + 4 gambar |
| Temuan & rekomendasi mudah dipahami | ✅ |
| Data/hasil bisa dipakai anggota lain | ✅ `DATA_DICTIONARY.md`, export CSV |
| Pemeriksaan ketepatan sebelum dipakai | ✅ total per bulan cocok Excel (Agustus–November) |

**Larangan:** ❌ data dummy disajikan sebagai data nyata → **sudah dinyatakan terbuka** di README §2 dan laporan progres. Jangan pernah menghapus peringatan itu.

---

## 6. Final Deliverables — 5 dokumen (20 Des 2026, 23.59 WIB)

| # | Dokumen | Batas ukuran | Status | Siapa |
|---|---|---|---|---|
| 1 | **Project Brief (.PDF)** — template resmi | 10 MB | ⚠️ draf `docs/PROJECT-BRIEF-DRAFT.md` | 👤 pindah ke template + isi bagian `[DIISI TIM]` |
| 2 | **Slide presentasi** (.PPTX/.PDF) | 10 MB | ⚠️ outline `docs/SLIDE-OUTLINE.md` | 👤 desain |
| 3 | **Video 10 menit** di YouTube, wajah tiap anggota tampil | — | ⚠️ naskah `docs/VIDEO-SCRIPT.md` | 👤 rekam |
| 4 | **Repo GitHub (.ZIP)** + README lengkap + **link model di Google Drive** | 100–200 MB | ⚠️ repo siap, ZIP tersedia dari rilis GitHub; **link model belum** | 👤 upload model, lalu rilis `v1.1.0` dan pakai ZIP-nya |
| 5 | **Panduan penggunaan** (.PDF) atau video tutorial | 10 MB / 100 MB | ⚠️ panduan kasir PDF ada; cek cakupan pemilik | 👤 |

### Syarat README untuk ZIP (poin 4)

| Syarat | Status |
|---|---|
| Deskripsi singkat proyek | ✅ |
| Petunjuk setup environment | ✅ |
| **Tautan model ML** (Drive, dapat diakses `capstone@student.devacademy.id`) | ❌ **belum ada** |
| Cara menjalankan aplikasi | ✅ |
| Template environment (`.env.example`) | ✅ 3 app sudah punya |

**Catatan ukuran:** repo sekarang **8,1 MB** (tanpa `node_modules`). Playbook menyebut 100–200 MB. Kemungkinan itu panduan batas atas, bukan minimum. Kalau formulir menolak file kecil, sertakan dataset + model terlatih di dalam ZIP. **Perlu dicek saat mengunggah.**

**Link resmi:**

- Template Project Brief: https://dicoding.id/Asah26-ProjectBriefTemplate
- Laporan Kemajuan: https://www.dicoding.id/Asah26-LaporanKemajuan
- Final Deliverables: https://www.dicoding.id/Asah26-FinalDeliverables
- 360 Feedback: https://www.dicoding.id/Asah26-360Feedback
- Timeline: https://dicoding.id/Asah26-TimelineCapstone

---

## 7. Side Quest — yang belum diambil

Nilai tambah, bukan penghalang kelulusan.

| Item | Status | Perkiraan |
|---|---|---|
| Tes frontend (Vitest) | ✅ 31 tes | — |
| CI GitHub Actions | ✅ backend, ai-service, frontend | — |
| PWA (aplikasi terpasang) | ✅ permintaan klien | — |
| Socket.IO realtime (sekarang polling) | ⚠️ `render.yaml` sudah ada, belum dipakai | 2–3 jam + keputusan hosting |
| WhatsApp Cloud API tersambung | ⚠️ kode siap, nomor belum | 1–2 jam |
| Mockup/wireframe | ❌ tidak ada artefak; jangan dibuat mundur lalu diklaim "sebelum pengembangan" | — |

---

## 8. Risiko yang harus ditutup sebelum demo

| Risiko | Dampak | Tindakan |
|---|---|---|
| ~~Database terkunci saat demo~~ **SUDAH DITUTUP** | Dulu: session pooler 5432, 30 bersamaan → 11 gagal, lalu semua gagal | Runtime dipindah ke **transaction pooler 6543**. Diukur ulang: 30/40/60/80/100 bersamaan → **semua 200**. Rincian: `DEPLOY-MIGRATION.md` §3.1a |
| ~~HPP terbaca kasir lewat API~~ **SUDAH DITUTUP** | — | `backend/src/utils/redact.js` + tes integrasi |
| ~~Data asli belum masuk~~ **SUDAH MASUK** | — | 36 transaksi asli 1–4 Des dari struk POS. Sisa risiko: HPP 2 menu baru masih estimasi, dan data Agu–Nov tidak lagi ada di produksi |
| **Izin data UMKM** | melanggar larangan Main Quest | Siapkan surat/izin tertulis pemilik untuk Excel dan nama |
| **Mentoring belum tercatat di platform** | hilang dari penilaian individu | Booking sekarang, sebelum 13 Des |

---

## 9. Urutan kerja yang disarankan (diperbarui 4 Des malam)

**Sebelum 6 Des 23.59**
1. 👤 **Laporan Kemajuan** — keenam anggota mengisi sendiri
2. 👤 Booking mentoring via Dicoding Mentoring Platform (paling lambat 13 Des)
3. 👤 Pemilik mengonfirmasi HPP Kopi Coklat & Ice Coklat Cees (sekarang estimasi)

**7–13 Des**
4. 👤 Unggah `ai-service/models/` ke Google Drive, beri akses `capstone@student.devacademy.id`, isi link di README
5. 👤 Pindahkan `docs/PROJECT-BRIEF-DRAFT.md` ke template resmi, isi bagian `[DIISI TIM]`
6. 👤 Desain slide dari `docs/SLIDE-OUTLINE.md`
7. 👤 Surat/izin tertulis UMKM untuk data Excel, struk, dan nama pemilik

**14–19 Des**
8. 👤 Demo ke UMKM, catat feedback, minta final survey
9. 👤 Rekam video dari `docs/VIDEO-SCRIPT.md` (wajah tiap anggota)
10. Rilis `v1.1.0`, lalu pakai ZIP rilis itu untuk Final Deliverable #4

**20 Des 23.59** — kirim semua. **18–21 Des** — 360 Feedback.
