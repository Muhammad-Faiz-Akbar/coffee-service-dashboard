# Kesiapan Submission — Peta Kepatuhan Playbook

Sumber acuan: `konteks/Asah 2026 - Capstone Playbook.pdf` (update 11 Nov 2026) dan
`konteks/[Asah 2026] Mekanisme Mandatory Achievement.pdf` (update 11 Agu 2026).

Dibuat 4 Desember 2026. Tanda: ✅ selesai · ⚠️ sebagian · ❌ belum ada · 👤 butuh manusia.

---

## 1. Jawaban singkat: siap hari ini?

**Untuk demo ke UMKM: ya.** Aplikasi live, semua pemeriksaan lulus, alur utama bisa dijalankan dari HP.

**Untuk submission final: belum.** 4 dari 5 dokumen final deliverable belum ada, dan 3 di antaranya butuh rekaman/desain yang tidak bisa dikerjakan mesin.

| Lapisan | Kondisi | Sisa pekerjaan |
|---|---|---|
| Produk (MVP live) | **95%** | 2 perbaikan kecil + 1 keputusan hosting |
| Dokumen final (5 item) | **20%** | Project Brief, slide, video, panduan, link model |
| Milestone administratif | **50%** | Laporan Kemajuan (jatuh tempo 6 Des), mentoring |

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
| Mudah dipakai, ada panduan | ⚠️ | dokumen ada (`GO-LIVE-DATA.md`, `ACCOUNTS.md`), **panduan penggunaan PDF belum** |
| Bisa dibuka di browser termasuk ponsel, tanpa instalasi | ✅ | Vercel, diuji 390×844 |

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
| README menjelaskan masalah + **pengguna sasaran** + **cara ditangani sebelum ada solusi** | ⚠️ | isi ada di `ai-service/README.md` §1, tetapi tidak diberi judul eksplisit seperti yang dicari asesor |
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
| 1 | **Project Brief (.PDF)** — template resmi | 10 MB | ❌ belum | 👤 isi form + Claude draft isi |
| 2 | **Slide presentasi** (.PPTX/.PDF) | 10 MB | ❌ belum | 👤 desain + Claude outline |
| 3 | **Video 10 menit** di YouTube, wajah tiap anggota tampil | — | ❌ belum | 👤 rekam |
| 4 | **Repo GitHub (.ZIP)** + README lengkap + **link model di Google Drive** | 100–200 MB | ⚠️ repo siap, **link model belum** | Claude + 👤 upload |
| 5 | **Panduan penggunaan** (.PDF) atau video tutorial | 10 MB / 100 MB | ❌ belum | Claude draft |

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
| Tes frontend (Vitest) | ❌ | 3–4 jam |
| CI GitHub Actions | ❌ | 1–2 jam |
| Socket.IO realtime (sekarang polling) | ⚠️ `render.yaml` sudah ada, belum dipakai | 2–3 jam + keputusan hosting |
| WhatsApp Cloud API tersambung | ⚠️ kode siap, nomor belum | 1–2 jam |
| Mockup/wireframe | ❌ | 2 jam |

---

## 8. Risiko yang harus ditutup sebelum demo

| Risiko | Dampak | Tindakan |
|---|---|---|
| **Database bisa terkunci total saat demo** | Session pooler 5432 + instance Vercel yang hangat menghabiskan 15 koneksi Supabase. Diukur 4 Des: 30 bersamaan → 11 gagal; sesudahnya **satu permintaan pun gagal** selama beberapa menit | Pindahkan runtime ke **transaction pooler 6543** (`?pgbouncer=true&connection_limit=1`), `DIRECT_URL` tetap 5432. Rincian + angka: `DEPLOY-MIGRATION.md` §3.1a |
| **HPP terbaca kasir lewat API** | kasir bisa lihat margin lewat DevTools | Perbaiki, atau jangan diklaim "sudah dibatasi" |
| **Data asli belum masuk** | dashboard "hari ini" menampilkan Rp 0 saat demo | Catat 5–10 transaksi nyata sebelum demo, atau jelaskan sebagai data contoh |
| **Izin data UMKM** | melanggar larangan Main Quest | Siapkan surat/izin tertulis pemilik untuk Excel dan nama |
| **Mentoring belum tercatat di platform** | hilang dari penilaian individu | Booking sekarang, sebelum 13 Des |

---

## 9. Urutan kerja yang disarankan

**Hari ini (4 Des)**
1. Isi **Laporan Kemajuan** — semua anggota, jangan tunggu 6 Des
2. Set `connection_limit=1&pool_timeout=15` di Vercel → redeploy (bukan 15)
3. Serahkan `docs/CLAUDE-TASKS.md` ke Claude

**5–6 Des**
4. Claude: perbaikan HPP, tes frontend, CI, README compliance
5. Kamu: booking mentoring via platform
6. Kamu: upload model ke Drive + beri akses `capstone@student.devacademy.id`

**7–13 Des**
7. Draft Project Brief (Claude) → pindahkan ke template resmi
8. Outline slide (Claude) → desain
9. Naskah video 10 menit (Claude) → rekam

**14–19 Des**
10. Demo ke UMKM + catat feedback + minta final survey
11. Panduan penggunaan (PDF)
12. Rekaman video + edit

**20 Des 23.59** — kirim semua.
