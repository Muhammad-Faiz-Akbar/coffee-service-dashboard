# Coffee Project — Titik Mulai Sesi

**Dibuat 5 Desember 2026, 10:20 WIB.** Semua angka di sini diverifikasi langsung, bukan dari ingatan.

Baca ini dulu sebelum menyentuh apa pun. Untuk sesi baru, dokumen ini menggantikan riwayat percakapan.

---

## 1. Keadaan sekarang

| Hal | Nilai terverifikasi |
|---|---|
| Tanggal | **5 Des 2026** |
| Repo kerja | `/home/vazix/Projects/Github/coffee-service-dashboard` |
| Commit | `9b2fbfb` — lokal, upstream, dan fork **sama** |
| Branch | `feat/genai-rag-intent-whatsapp` |
| Tes backend | **39 lulus**, 19 dilewati (5 file) |
| Tes frontend | **43 lulus** (4 file) |
| Verifikasi live | **14 lulus, 0 gagal, 1 peringatan** |
| Aplikasi | https://coffee-service-dashboard.vercel.app |

### Pilot SUDAH BERJALAN

Produksi berisi data nyata, bukan lagi dummy:

| Tanggal | Transaksi | Cup | Omzet | Dibatalkan |
|---|---|---|---|---|
| 1 Des | 11 | 22 | Rp408.000 | 0 |
| 2 Des | 8 | 15 | Rp294.000 | 0 |
| 3 Des | 10 | 13 | Rp238.000 | 0 |
| 4 Des | 13 | 22 | Rp406.000 | 4 |
| **Total** | **46** | **72** | **Rp1.346.000** | 4 |

- 36 transaksi pertama = impor struk asli (`clientId` berawalan `import-`)
- 10 transaksi berikutnya = **pencatatan nyata pemilik** mulai 4 Des
- 4 dibatalkan = kemungkinan pemilik sedang mencoba tombol batalkan

**Akun di produksi:** `farhan` (OWNER) · `tes` (OWNER) · `kasir1` (KASIR) · 20 menu · 3 kategori · 1 entri kas.

⚠️ **Dua akun OWNER.** `tes` kemungkinan akun percobaan. Perlu diputuskan: dinonaktifkan atau dibiarkan.

---

## 2. Dua database — jangan tertukar

| | Ref | Port | Dipakai |
|---|---|---|---|
| **Produksi** | `fhsmlcsoedenibglzhwq` | 6543 | Vercel + data warung |
| **Pengembangan** | `qxlvieejukaohvyhbvum` | 6543 | `backend/.env`, tempat mencoba |

```bash
cd backend
npm run db:which                              # sedang di mana?
set -a; . ./.env.production; set +a           # pindah ke produksi (terminal ini saja)
```

Pengaman menolak perintah destruktif di produksi tanpa `--force-prod`, dan mengenali `PROD_DB_REF` yang masih placeholder sebagai "belum diisi".

---

## 3. Yang sudah selesai

**Produk**
- Kasir/POS: keranjang, uang pas/50rb/100rb, kembalian, antrean offline (outbox localStorage)
- Rekap harian, dashboard, export Excel, kas masuk/keluar
- **PWA**: bisa dipasang di HP, tetap terbuka saat offline
- **Cetak struk 58 mm** ke printer Bluetooth RPP02N (dialog cetak Android + RawBT)
- **Logo di struk** yang bisa diganti pemilik; baris Kasir & Meja dihapus
- **Kategori menu** bisa ditambah/diubah/diberi warna oleh pemilik
- **Foto menu**: unggah/ganti/hapus, tampil di kartu kasir
- Akun: ubah nama/username/peran, nonaktifkan, tanpa password default di repo

**Gen AI**
- Intent classifier 6 kelas (acc 0,9359 · macro F1 0,9382)
- Sentimen 2 kelas (macro F1 0,9206)
- RAG 30 chunk, hit@1 0,95 (baseline 0,833)
- Gemini 2.5 Flash aktif untuk fitur generatif
- Webhook WhatsApp: kode siap, nomor belum tersambung
- Serving FastAPI v1.1.0, 8 endpoint

**Data & operasi**
- Data dummy dihapus; 36 struk asli diimpor dan cocok persis Rp1.171.000
- Menu diselaraskan dengan struk: 2 harga dikoreksi, 2 menu ditambah
- Pengaman database (`db-guard`), pemisahan dev/produksi
- Panduan kasir PDF 4 halaman

**Dokumen final (dari PR #20–#21)**
- `docs/PROJECT-BRIEF-DRAFT.md`, `SLIDE-OUTLINE.md`, `VIDEO-SCRIPT.md`
- `.github/workflows/ci.yml` — CI backend, ai-service, frontend
- `docs/PANDUAN-CETAK-STRUK.md`

---

## 4. Yang belum selesai

| Item | Status | Siapa |
|---|---|---|
| **Laporan Kemajuan** — deadline **6 Des 23.59** | ❓ belum dipastikan | semua anggota, formulir individu |
| **Mentoring Advisor** — batas **13 Des** | perlu dicek di platform | ketua tim |
| **Upload model ke Drive** + akses `capstone@student.devacademy.id` | ❌ belum | Faiz |
| Project Brief dipindahkan ke template resmi | draft ada | Faiz |
| Slide didesain dari outline | draft ada | Faiz |
| **Video 10 menit** (wajah tiap anggota) | ❌ belum | semua |
| ZIP repo untuk submission | belum dibuat | Faiz |
| Nomor WhatsApp Meta | ❌ belum | Faiz |
| HPP `Kopi Coklat` & `Ice Coklat Cees` | **estimasi**, perlu konfirmasi pemilik | Faiz |
| Foto menu | 1 dari 20 punya foto | pemilik |
| Latih ulang model forecasting | butuh 4–6 minggu data asli | nanti |

**Deadline berurutan:** 6 Des (Laporan Kemajuan) → 13 Des (mentoring) → 18–21 Des (360 feedback) → **20 Des 23.59** (final deliverables) → 22 Des 23.59 (cut-off MA#4).

---

## 5. Risiko yang masih terbuka

| Risiko | Dampak | Tindakan |
|---|---|---|
| Laporan Kemajuan belum diisi | masuk penilaian MA#4 | isi hari ini, jangan tunggu 6 Des |
| Model forecasting dilatih dari data dummy | kalau pemilik bertanya prediksi, jawabannya sampah | jangan dijanjikan; latih ulang nanti |
| Dua akun OWNER (`farhan`, `tes`) | membingungkan saat demo | putuskan nasib `tes` |
| Foto menu cuma 1 | kartu kasir kurang cepat dikenali | isi sambil jalan |
| Backup bergantung export manual | data hilang kalau tidak pernah export | jadwalkan tiap minggu |

---

## 6. Aturan yang tidak boleh dilanggar

1. **Jangan tambah `scikit-learn`/`scipy` ke `ai-service/requirements.txt`** — batas 250 MB fungsi Vercel. Ada di `requirements-ml.txt` untuk training.
2. **Jangan commit `konteks/`** — data keuangan asli UMKM, sudah di `.gitignore`.
3. **Jangan tulis password/token di dokumen atau chat.** Repo publik.
4. **Jangan ubah bentuk respons API tanpa frontend di PR yang sama** — pernah memunculkan "Rp NaN".
5. **Jangan hapus peringatan "data dummy"** di README — itu bukti kejujuran yang diminta Playbook.
6. **Migrasi setelah ada data asli: hanya menambah** kolom/tabel. Jangan `DROP`/`RENAME` kolom berisi data.
7. **Jangan ganti database selama pilot** — transaksi berikutnya akan masuk ke database yang salah.

---

## 7. Perintah yang sering dipakai

```bash
# --- di backend ---
npm test                                     # 39 lulus, 19 dilewati
RUN_DB_TESTS=1 npx vitest run --mode db      # butuh .env, pakai database dev
npm run db:which                             # sedang di database mana
npm run db:report                            # isi database
npm run clean:test-residue                   # sisa data uji (dry-run)
npm run menu:sync-receipts                   # selaraskan menu dengan struk

# --- produksi (terminal ini saja) ---
set -a; . ./.env.production; set +a
npm run db:report

# --- di frontend ---
npm test                                     # 43 lulus
npm run build

# --- verifikasi live ---
./scripts/verify-deployment.sh
```

---

## 8. Alur rilis (sudah terbukti)

```bash
# 1. uji dulu
cd backend && npm test
cd frontend && npm test && npm run build

# 2. commit + push
git add -A && git commit -m "..." && git push origin feat/genai-rag-intent-whatsapp

# 3. PR ke upstream, lalu merge
gh pr create --repo siddiqmifthahul/coffee-service-dashboard \
  --base main --head feat/genai-rag-intent-whatsapp --title "..." --body-file /tmp/pr.md
gh pr merge <N> --repo siddiqmifthahul/coffee-service-dashboard --merge --delete-branch
gh pr view <N> --repo siddiqmifthahul/coffee-service-dashboard --json state --jq '.state'   # harus MERGED

# 4. sinkronkan fork (Vercel membangun dari fork)
gh api repos/Muhammad-Faiz-Akbar/coffee-service-dashboard/merge-upstream -X POST -f branch=main

# 5. tunggu Vercel Ready (60–120 detik), baru verifikasi
```

**Jebakan:** `gh pr merge` sering tidak mengeluarkan output meski berhasil — periksa `--json state`. `merge-upstream` membalas "not behind the upstream" = sukses, bukan error. Branch bisa tertinggal kalau anggota tim lain merge lebih dulu: `git pull origin main` sebelum membuat PR.

---

## 9. Dokumen rujukan

| Dokumen | Isi |
|---|---|
| `HANDOVER.md` | peta proyek per peran |
| `docs/SUBMISSION-CHECKLIST.md` | kepatuhan Playbook per item + deadline |
| `docs/CLAUDE-TASKS.md` | tugas untuk anggota lain + status awal |
| `docs/STAGING-SETUP.md` | cara berganti database, aturan migrasi |
| `docs/GO-LIVE-DATA.md` | hapus dummy, impor CSV |
| `docs/PANDUAN-KASIR.md` + PDF | panduan cetak untuk barista |
| `docs/ACCOUNTS.md` | peran, kelola akun, pemulihan password |
| `docs/api-contract.md` | kontrak API backend & AI |
| `docs/DEPLOY-MIGRATION.md` | migrasi Vercel + batas koneksi |

Obsidian: `~/Documents/Obsidian/KoofrSync/Coffee Service/` — 11 catatan + canvas, indeks di `Coffee Service.md`.

---

## 10. Tiga langkah pertama sesi baru

1. **Pastikan database tidak tertukar:** `cd backend && npm run db:which`
2. **Cek apakah Laporan Kemajuan sudah diisi** — kalau belum, itu yang paling mendesak (deadline 6 Des 23.59)
3. **Baca `docs/SUBMISSION-CHECKLIST.md`** untuk melihat sisa dokumen final

Jangan mulai dari kode. Yang tersisa hampir semuanya dokumen dan rekaman.
