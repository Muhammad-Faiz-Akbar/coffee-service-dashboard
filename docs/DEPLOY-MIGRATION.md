# Migrasi Deployment ke Akun Vercel Milik UMKM

**Tujuan:** memindahkan tiga project Vercel (`frontend`, `backend`, `ai-service`) dari akun pribadi salah satu anggota tim ke akun Vercel dengan email khusus UMKM — tanpa downtime, tanpa kehilangan konfigurasi.

**Kapan dipakai:** saat serah terima aset digital ke UMKM, atau saat tim ingin seluruh aset berada di satu akun resmi.

---

## 0. Kondisi awal yang perlu dipahami

| Hal | Kondisi saat dokumen ini ditulis (4 Des 2026) |
|---|---|
| Pemilik project | akun Vercel pribadi salah satu anggota tim |
| Domain | `coffee-service-dashboard.vercel.app`, `coffee-service-api.vercel.app`, `coffee-service-ai.vercel.app` |
| Database | Supabase — **sudah dipindah ke akun baru**, tapi Vercel masih memakai connection string lama |
| Env var | tersimpan di masing-masing project Vercel, **tidak ada di repo** |

⚠️ **Temuan penting:** backend masih sehat (`db: ok`, 18 menu, 78 transaksi November) karena Vercel masih menunjuk ke Supabase **lama**. Kalau project Supabase lama dihapus sebelum yang baru siap, aplikasi langsung mati. Urutan migrasi di bawah menempatkan database lebih dulu karena itu.

---

## 1. Dua cara, dan mana yang dipakai

### Cara A — Claim Deployments (**disarankan**)

Vercel menyediakan alur resmi untuk memindahkan project antar akun **berbeda pemilik**, termasuk sesama Hobby. Yang ikut pindah: deployment, environment variable, domain & alias, koneksi Git, dan region fungsi. Downtime nol.

Syarat: pemilik akun lama harus membuat **transfer request** (butuh API token miliknya).

### Cara B — Hapus lalu buat ulang

Project dihapus, lalu dibuat baru di akun UMKM dengan nama yang sama. Lebih sederhana dipahami, tapi: ada downtime, env var harus diketik ulang, dan riwayat deployment hilang.

**Pakai Cara A.** Cara B hanya jadi rencana cadangan kalau transfer ditolak.

---

## 2. Urutan migrasi (jangan diubah)

```
[1] Siapkan database baru  →  [2] Migrasi & seed DB  →  [3] Transfer 3 project
                                                        →  [4] Update env var DB
                                                        →  [5] Redeploy berurutan
                                                        →  [6] Verifikasi
```

Alasannya: env var `DATABASE_URL` ikut pindah saat transfer (masih menunjuk DB lama). Jadi setelah transfer, env var itu **wajib** diperbarui. Kalau database belum siap, langkah 4 akan menunjuk ke DB kosong dan aplikasi tampil kosong.

---

## 3. Langkah 1–2: database Supabase baru

### 3.1 Ambil connection string

Di project Supabase **baru** → **Settings → Database → Connection string → tab ORM (Prisma)**:

- `DATABASE_URL` = **transaction pooler port 6543**, dengan `?pgbouncer=true&connection_limit=1`
- `DIRECT_URL` = **session pooler port 5432**, tanpa parameter tambahan (dipakai migrasi)

> Kenapa 6543 untuk aplikasi? Karena backend ini berjalan di **Vercel (serverless)**.
> Session mode 5432 menahan satu koneksi selama klien terhubung; instance Vercel tetap
> "hangat" setelah request selesai, jadi beberapa instance saja sudah menghabiskan 15
> koneksi Supabase dan **mengunci database untuk semua orang**. Transaction mode melepas
> koneksi saat idle. Diukur: 5432 tetap terkunci bermenit-menit setelah dibanjiri,
> 6543 pulih dalam ~5 detik. Selisih kecepatan (~600 ms vs ~100 ms per query) tidak
> terasa untuk aplikasi kasir. Rincian + angka: §3.1a.

### 3.1a Batas koneksi (penyebab paling sering "kadang error 500")

Supabase memberi **15 koneksi** untuk seluruh database. `connection_limit` adalah jumlah
koneksi yang boleh dibuka **satu instance**, bukan batas total. Jadi `15 ÷ connection_limit`
= jumlah instance yang bisa hidup bersamaan.

| Nilai | Instance maksimal | Akibat |
|---|---|---|
| `15` | **1** | satu instance memakai seluruh pool → sisanya ditolak |
| `5` | 3 | instance keempat gagal |
| **`1`** | **15** | aman |

Angka lebih besar terasa "lebih longgar", padahal justru lebih cepat habis.

Gejala kalau salah — termasuk dari health check, sehingga Vercel bisa menandai deployment
tidak sehat:

```
FATAL: (EMAXCONNSESSION) max clients reached in session mode - pool_size: 15
```

**Diukur 4 Des 2026** pada deployment Vercel dengan session mode 5432:

| Beban bersamaan | Hasil |
|---|---|
| 30 permintaan `/api/v1/health` | 19 sukses, **11 gagal 503** (`"db":"down"`) |
| 40 permintaan | 20 sukses, **20 gagal** |
| Sesudahnya, satu permintaan pun | **gagal** — pool terkunci beberapa menit |

**Sesudah pindah ke transaction pooler 6543** (deployment live, 4 Des 2026 07:17 WIB):

| Beban bersamaan | Sebelum (5432) | Sesudah (6543) |
|---|---|---|
| 10 | — | **10/10 sukses** |
| 30 | 19/30 | **30/30 sukses** |
| 40 | 20/40 | **40/40 sukses** |
| 60 | — | **60/60 sukses** |
| 80 | — | **80/80 sukses** |
| 100 | — | **100/100 sukses** |
| Satu permintaan tepat sesudah beban | **gagal** | **sukses** |

100 permintaan serentak berhasil 100% walaupun pool Supabase hanya 15 koneksi — itu bukti
Supavisor memultipleks banyak klien ke sedikit koneksi server. Setelah beban berhenti,
layanan langsung normal (tidak ada masa terkunci).

Catatan: 100 permintaan serentak bukan beban realistis untuk satu warung kopi. Angka ini
dipakai hanya untuk membuktikan tidak ada lagi penguncian, bukan sebagai target kapasitas.

Kalau password mengandung karakter khusus, **encode dulu**: `@` → `%40`, `#` → `%23`, `/` → `%2F`.

### 3.2 Migrasi skema + isi data

Dari laptop (butuh Node ≥ 20):

```bash
cd backend
export DATABASE_URL="postgresql://postgres.<ref-baru>:<PASSWORD>@aws-1-<region>.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
export DIRECT_URL="postgresql://postgres.<ref-baru>:<PASSWORD>@aws-1-<region>.pooler.supabase.com:5432/postgres"

npx prisma migrate deploy      # buat tabel (memakai DIRECT_URL, port 5432)
npm run db:seed                # akun demo + 18 menu + data dummy Agu–Nov 2026
```

**Verifikasi sebelum lanjut:**
```bash
npx prisma studio              # harus terlihat tabel User, Product, Transaction berisi data
```

Kalau `db:seed` gagal karena data sudah ada, pakai `npx prisma migrate reset --force` **hanya di database baru** (menghapus seluruh isi DB tersebut).

---

## 4. Langkah 3: transfer project (Cara A)

### 4.1 Pemilik akun lama membuat API token

Hanya pemilik akun lama yang bisa. Beri tahu dia:

1. Buka https://vercel.com/account/tokens
2. **Create Token** → nama `transfer-coffee-service` → scope **Full Account** → expiry 1 hari
3. Salin token (diawali `vercel_...`) — hanya dipakai untuk langkah berikut, lalu **revoke**

### 4.2 Buat transfer request untuk tiap project

Jalankan **dari akun lama**, ganti `<TOKEN>`:

```bash
TOKEN="vercel_xxxxxxxx"

for p in coffee-service-dashboard coffee-service-api coffee-service-ai; do
  echo "== $p"
  curl -s -X POST "https://api.vercel.com/projects/$p/transfer-request" \
    -H "Authorization: Bearer $TOKEN"
  echo
done
```

Balasannya berupa kode, misalnya:
```json
{"code":"f99cc49a-602e-4786-a748-762dfb205880"}
```

> API ini mengembalikan `code` yang berlaku **24 jam**. Kalau lebih dari itu, ulangi.

### 4.3 Akun UMKM meng-claim

Untuk tiap kode, buka di browser (sudah login akun UMKM):

```
https://vercel.com/claim-deployment?code=<CODE>
```

Pilih team/akun → **Transfer** → setujui bila muncul syarat.

> ⚠️ **Jangan bagikan URL claim ke siapa pun.** Siapa pun yang memegangnya bisa mengambil alih project. Kirim lewat chat pribadi, bukan grup.

Ulangi untuk ketiga project. Transfer biasanya 10 detik–10 menit per project.

### 4.4 Setelah transfer, cek domain

Buka tiap project → **Settings → Domains**. Yang diharapkan: domain pendek tetap ada (`coffee-service-dashboard.vercel.app`, dst.).

Kalau domain pendek hilang dan hanya tersisa `<nama>-<slug-baru>.vercel.app`, **tambahkan kembali** domain pendeknya lewat **Add → Add existing**. Project name tidak berubah, jadi domain itu masih bisa dipakai.

**Kalau URL benar-benar berubah**, semua env var yang menyimpan URL harus diperbarui (lihat tabel §6) — dan tautan di `README.md` serta PR perlu disesuaikan.

---

## 5. Langkah 4: perbarui environment variable

Setelah transfer, env var masih menunjuk database **lama**. Perbarui di project **`coffee-service-api`**:

| Key | Nilai baru |
|---|---|
| `DATABASE_URL` | Supabase baru, **port 6543**, `?pgbouncer=true&connection_limit=1` |
| `DIRECT_URL` | connection string Supabase **baru** (port 5432) |

Sekalian rapikan yang lain di project yang sama:

| Key | Nilai |
|---|---|
| `JWT_SECRET` | string acak panjang (kalau masih memakai nilai lama, ganti) |
| `CORS_ORIGIN` | URL frontend (lihat §6) |
| `AI_SERVICE_URL` | URL ai-service |
| `AI_TIMEOUT_MS` | `15000` |

> **Catatan keamanan:** `JWT_SECRET` lama ikut pindah saat transfer. Karena nilainya pernah ada di akun pribadi anggota, sebaiknya diganti. Efeknya semua sesi login lama tidak berlaku — untuk aplikasi demo ini tidak masalah.

---

## 6. Langkah 5: redeploy berurutan

### Kenapa harus redeploy sama sekali?

Di Vercel **tidak ada tombol "restart"**. Environment variable disuntikkan saat build/deploy, bukan dibaca ulang oleh deployment yang sedang jalan. Jadi:

- Mengubah env var di dashboard **tidak** mengubah apa pun sampai ada deployment baru.
- **Redeploy** artinya build ulang dari commit yang sama dengan env var terbaru. Tidak perlu mengubah kode.
- Untuk `VITE_*`, nilainya **dibekukan ke dalam file JS** saat build. Jadi wajib build ulang — bukan sekadar "restart".

Itulah sebabnya tabel di bawah bisa terlihat seperti "setiap perubahan harus redeploy". Sebenarnya yang dimaksud: **setiap perubahan env butuh satu deployment baru**, dan urutannya mengikuti ketergantungan.

### Kapan urutan 5 langkah ini perlu, dan kapan tidak

Tabel 5 langkah hanya perlu kalau **URL antar-project berubah**. Bandingkan dua kasus:

| Situasi | URL berubah? | Yang perlu dilakukan |
|---|---|---|
| **Transfer dengan nama project sama** (Claim Deployments) — domain ikut pindah | Tidak | Cukup redeploy project yang env var-nya berubah (biasanya hanya backend), plus ai-service kalau kodenya baru |
| **Buat ulang project dengan nama berbeda** — domain baru | Ya | Ikuti 5 langkah berurutan |
| **Domain pendek hilang setelah transfer** | Ya | Ikuti 5 langkah berurutan |

Cara memastikannya: buka tiap project → **Settings → Domains**. Kalau `coffee-service-dashboard.vercel.app` (dst.) masih sama seperti sebelumnya, berarti URL tidak berubah dan langkah 3–5 bisa dilewati.

### Kalau URL tidak berubah (kasus paling umum)

1. **ai-service** → isi `GEMINI_API_KEY`, `EMBEDDING_PROVIDER` → Redeploy
2. **backend** → isi `DATABASE_URL`, `DIRECT_URL` → Redeploy
3. **frontend** → hanya kalau mau menambah `VITE_REALTIME=polling` → Redeploy

Selesai. `AI_SERVICE_URL`, `VITE_API_URL`, dan `CORS_ORIGIN` tidak perlu disentuh karena nilainya masih sama.

### Kalau URL berubah

Urutannya penting karena tiap project butuh URL project lain:

1. **ai-service** dulu (tidak bergantung project lain) → catat URL-nya
2. **backend** (`AI_SERVICE_URL` harus sudah menunjuk ai-service) → catat URL-nya
3. **frontend** (`VITE_API_URL` menunjuk backend) — **wajib build ulang**
4. Kembali ke **backend** → set `CORS_ORIGIN` = URL frontend → redeploy
5. Kembali ke **ai-service** → set `CORS_ORIGIN` = URL backend → redeploy (kebersihan konfigurasi; backend→AI adalah server-to-server sehingga CORS tidak memblokir)

Langkah 4–5 disebut "(lagi)" karena itu **pass kedua** pada project yang sama, setelah URL frontend/backend diketahui. Bukan project berbeda.

### ⚠️ Jebakan: "Redeploy" bisa membangun ulang commit LAMA

Ini kesalahan paling mahal dan paling sering terjadi.

Tombol **Redeploy** di tab Deployments **membangun ulang deployment yang kamu klik**, termasuk commit lamanya. Kalau kamu menekan Redeploy pada deployment dari 13 November, hasilnya tetap kode 13 November — meskipun `main` sudah berisi kode terbaru. Env var baru akan terbaca, tapi **kode barunya tidak masuk**.

Gejalanya: env var seperti `GEMINI_API_KEY` sudah aktif (LLM jalan), tetapi fitur baru tetap tidak ada.

Cara memastikan kamu membangun commit terbaru:

1. Buka tab **Deployments**.
2. Lihat kolom **Source** / **Branch** tiap baris. Cari yang **Branch = `main`** dan commit-nya paling baru.
3. Kalau yang paling atas masih commit lama, jangan pakai Redeploy. Pakai **⋯ → Deploy** atau hubungkan ulang Git lalu push commit baru ke `main` agar Vercel membangun otomatis.

Cara paling aman: **merge PR ke `main`**. Setiap commit baru di `main` memicu build baru dari kode terbaru. Kalau tidak ada build otomatis, berarti project Vercel belum terhubung ke repo Git — sambungkan dulu di **Settings → Git**.

Untuk memverifikasi hasilnya, jangan lihat status "Ready" saja. Panggil endpoint dan periksa field `version`:

```bash
curl -s https://coffee-service-ai.vercel.app/ | python3 -m json.tool
```

Kode baru mengembalikan `"version": "1.1.0"` beserta `models` dan `rag`. Kode lama tidak punya field `version` sama sekali.

### Tabel env var lengkap

**Project `coffee-service-ai`** (Root Directory: `ai-service`)

| Key | Nilai | Wajib |
|---|---|---|
| `GEMINI_API_KEY` | dari https://aistudio.google.com/apikey | ya, untuk LLM |
| `GEMINI_MODEL` | `gemini-2.5-flash` | ya |
| `GEMINI_TIMEOUT_MS` | `12000` | opsional |
| `CACHE_TTL_SECONDS` | `600` | opsional |
| `EMBEDDING_PROVIDER` | `local` (atau `gemini` bila index dibangun ulang) | ya |
| `CORS_ORIGIN` | URL backend | opsional |

**Project `coffee-service-api`** (Root Directory: `backend`)

| Key | Nilai | Wajib |
|---|---|---|
| `DATABASE_URL` | Supabase baru, port 6543, `?pgbouncer=true&connection_limit=1` | ya |
| `DIRECT_URL` | Supabase baru, port 5432 | ya |
| `JWT_SECRET` | string acak panjang | ya |
| `JWT_EXPIRES_IN` | `7d` | opsional |
| `CORS_ORIGIN` | URL frontend | ya |
| `AI_SERVICE_URL` | URL ai-service | ya |
| `AI_TIMEOUT_MS` | `15000` | opsional |
| `WA_VERIFY_TOKEN` | string acak | hanya bila pakai WhatsApp |
| `WA_ACCESS_TOKEN` | token Meta | hanya bila pakai WhatsApp |
| `WA_PHONE_NUMBER_ID` | dari Meta | hanya bila pakai WhatsApp |
| `WA_APP_SECRET` | dari Meta | hanya bila pakai WhatsApp |
| `WA_OWNER_PHONE` | `628xxx` | hanya bila pakai WhatsApp |

**Project `coffee-service-dashboard`** (Root Directory: `frontend`)

| Key | Nilai | Wajib |
|---|---|---|
| `VITE_API_URL` | URL backend, tanpa slash di akhir | ya |
| `VITE_REALTIME` | `polling` | ya untuk Vercel |

> `VITE_REALTIME=polling` penting: di Vercel backend berjalan serverless, sehingga Socket.IO tidak bisa dipertahankan. Tanpa nilai ini, frontend mencoba socket, gagal 3 kali, baru pindah ke polling — UI terasa lambat beberapa detik. Dengan `polling`, langsung sinkron tiap 15 detik.

---

## 7. Langkah 6: verifikasi

Di repo ada skrip yang mengecek ketiga project sekaligus, termasuk memastikan bundle frontend benar-benar memanggil backend yang baru:

```bash
chmod +x scripts/verify-deployment.sh
./scripts/verify-deployment.sh https://<fe-baru> https://<be-baru> https://<ai-baru>
```

Yang dicek:

| Bagian | Cek |
|---|---|
| Frontend | halaman 200, judul muncul, **bundle memanggil `VITE_API_URL` yang benar** |
| Backend | health, database terhubung, login owner, jumlah menu, endpoint tanpa token → 401, CORS mengizinkan frontend |
| AI | service hidup, model intent & sentimen termuat, RAG aktif, retrieval mengembalikan chunk benar |

Exit code `0` = semua cek wajib lulus. Kalau ada `✗`, pesan di bawahnya menunjukkan env var mana yang harus diperbaiki.

---

## 8. Cara B (cadangan): buat ulang project

Kalau transfer tidak bisa (misal pemilik akun lama tidak bisa dihubungi):

1. **Jangan hapus project lama dulu.**
2. Di akun UMKM: **Add New → Project → Import Git Repository** → pilih repo → ulangi 3 kali dengan Root Directory berbeda (`frontend`, `backend`, `ai-service`).
3. Isi env var sesuai §6 (nama project berbeda → URL berbeda).
4. Jalankan `scripts/verify-deployment.sh` dengan URL baru.
5. Setelah semua hijau, baru hapus project lama.

Konsekuensi: URL berubah, `README.md` dan tautan di PR perlu diperbarui.

---

## 9. Daftar periksa akhir

- [ ] Database Supabase baru berisi 18 menu + data transaksi (cek `prisma studio`)
- [ ] Tiga project ada di akun UMKM, bukan lagi di akun pribadi
- [ ] `DATABASE_URL` & `DIRECT_URL` di Vercel menunjuk Supabase **baru**
- [ ] `JWT_SECRET` sudah diganti
- [ ] `scripts/verify-deployment.sh` → exit code 0
- [ ] Login akun pemilik berhasil di URL baru (akun dibuat dengan `npm run user:create-owner`)
- [ ] Dashboard menampilkan angka, bukan Rp 0
- [ ] Asisten AI menjawab dan menampilkan sumber RAG
- [ ] Token Vercel sementara dari §4.1 sudah **di-revoke**
- [ ] Project Supabase lama baru dihapus setelah seminggu tanpa masalah
