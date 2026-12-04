# Memisahkan Database Pengembangan dari Produksi

Panduan ini mencegah satu kesalahan klasik: **menghapus penjualan nyata UMKM saat sedang mencoba-coba.**

**Masalahnya:** selama ini laptop, skrip, dan aplikasi Vercel menunjuk **database yang sama**. Selama belum ada data asli, itu tidak berbahaya. Begitu UMKM mulai mencatat penjualan sungguhan, setiap `db:seed --reset`, `db:purge-demo --yes`, atau migrasi yang salah bisa menghapus catatan mereka tanpa bisa dikembalikan.

**Solusinya:** dua database. Satu untuk produksi (dipakai aplikasi), satu untuk pengembangan (dipakai laptopmu).

---

## Gambaran hasil akhir

| | Database produksi | Database pengembangan |
|---|---|---|
| Dipakai oleh | Vercel (aplikasi yang dipakai warung) | laptopmu, skrip, percobaan |
| Isi | data penjualan nyata | data contoh, boleh dirusak |
| Yang mengubah | hanya `prisma migrate deploy` saat rilis | apa saja |
| Diatur di | Environment Variables Vercel | `backend/.env` |

Laptop **tidak pernah** menunjuk database produksi untuk pekerjaan sehari-hari.

---

## Langkah 1 — Buat project Supabase kedua

1. Buka https://supabase.com/dashboard
2. Klik **New project**
3. Nama: `coffee-service-dev`
4. Region: **ap-northeast-1 (Tokyo)** — harus sama dengan produksi, supaya perilakunya tidak berbeda
5. Generate password kuat, **simpan**
6. Klik **Create new project**, tunggu ±2 menit

✅ Yang harus terlihat: project baru muncul di daftar, statusnya **Active**.

⚠️ Akun gratis Supabase membolehkan **2 project aktif**. Kalau ada project lain yang menganggur, hentikan (pause) dulu.

---

## Langkah 2 — Ambil connection string project baru

1. Buka project `coffee-service-dev`
2. **Settings** → **Database**
3. Klik **Connection string** → tab **ORM (Prisma)**
4. Salin dua hal:

| Yang disalin | Port | Dipakai untuk |
|---|---|---|
| **Transaction pooler** | **6543** | aplikasi & skrip sehari-hari |
| **Session pooler** | 5432 | migrasi Prisma |

✅ Yang harus terlihat: host berbentuk `aws-1-ap-northeast-1.pooler.supabase.com`, dan user berbentuk `postgres.<ref-baru>`.

Catat **project ref baru** (bagian setelah `postgres.` sebelum `:`), misalnya `abcdefghijklmnop`.

---

## Langkah 3 — Arahkan laptop ke database pengembangan

Buka `backend/.env`, ubah **hanya** dua baris ini (password dan ref mengikuti project baru):

```bash
DATABASE_URL="postgresql://postgres.<ref-BARU>:<password-baru>@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
DIRECT_URL="postgresql://postgres.<ref-BARU>:<password-baru>@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres"
```

Lalu tambahkan baris ini — **isinya project ref PRODUKSI**, bukan yang baru:

```bash
PROD_DB_REF="<ref-produksi>"
```

Baris itu yang membuat pengaman tahu mana yang berbahaya.

---

## Langkah 4 — Bangun skema di database pengembangan

```bash
cd backend
npx prisma migrate deploy     # buat semua tabel
npm run db:seed               # 18 menu + data contoh + akun
```

✅ Yang harus terlihat di akhir: `✓ Seed selesai.` beserta username dan password seed yang dicetak sekali.

---

## Langkah 5 — Pastikan pengamannya bekerja

```bash
npm run db:which
```

Yang diharapkan:

```
database  : <ref-baru> · port 6543 (transaction) · bukan produksi
  produksi: tidak
```

Kalau masih tertulis **PRODUKSI**, berarti `DATABASE_URL` belum berubah — ulangi Langkah 3.

Sekarang coba yang sengaja berbahaya:

```bash
npm run db:purge-demo -- --yes
```

Di database pengembangan itu **boleh jalan**. Untuk melihat pengamannya bekerja, coba di database produksi (lewat `.env` sementara) — seharusnya muncul:

```
✗ Diblokir: "menghapus data dummy" akan mengubah database PRODUKSI.
```

---

## Langkah 6 — Vercel tidak perlu diubah

Project Vercel **tetap** memakai `DATABASE_URL` produksi. Jangan sentuh. Pemisahan ini hanya untuk laptop.

---

## Aturan main setelah ini

| Pekerjaan | Di mana | Perintah |
|---|---|---|
| Coba-coba, hapus data, reset | pengembangan | `npm run db:seed -- --reset`, `db:purge-demo --yes` |
| Uji fitur sebelum rilis | pengembangan | `npm run test:db` |
| Ubah skema (kolom/tabel baru) | pengembangan dulu | `npx prisma migrate dev --name <nama>` |
| Kirim skema ke produksi | produksi, saat rilis saja | `npx prisma migrate deploy` |
| Melihat data warung | produksi, **hanya baca** | `npm run db:report` |

### Kalau perlu migrasi ke produksi

Jangan jalankan `migrate dev` ke produksi — perintah itu bisa menghapus data. Yang benar:

```bash
# 1. Buat migrasi di database pengembangan
cd backend
npx prisma migrate dev --name tambah_kolom_x

# 2. Commit file migrasinya
git add prisma/migrations && git commit -m "feat(db): tambah kolom x"

# 3. Terapkan ke produksi — sementara, hanya untuk perintah ini
DATABASE_URL="<url-produksi-5432>" DIRECT_URL="<url-produksi-5432>" npx prisma migrate deploy
```

`migrate deploy` hanya menjalankan migrasi yang belum pernah jalan. Ia tidak menghapus data.

---

## Kalau ada yang salah di produksi

Satu-satunya jalan pulang adalah **backup**. Karena itu:

1. Export Excel dari halaman **Export Data** tiap minggu, simpan di Drive
2. Beri nama file dengan tanggal: `backup 2026-12-11.xlsx`
3. Jangan menimpa file lama

Tanpa backup, data yang terhapus tidak bisa dikembalikan — Supabase free tier hanya menyimpan backup harian beberapa hari dan pemulihannya butuh intervensi manual.

---

## Ringkasan satu layar

```
1. Supabase → New project → coffee-service-dev (region Tokyo)
2. Settings → Database → Connection string → salin 6543 dan 5432
3. backend/.env → DATABASE_URL (6543) + DIRECT_URL (5432) = project BARU
                 PROD_DB_REF = project LAMA
4. npx prisma migrate deploy && npm run db:seed
5. npm run db:which   → harus "bukan produksi"
6. Vercel: jangan diubah
```
