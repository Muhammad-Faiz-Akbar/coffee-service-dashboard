# Akun & Hak Akses

Siapa bisa melakukan apa, cara membuat akun, dan cara mencabutnya.

**Aturan dasar:** tidak ada password bawaan di repo ini. Repo publik berarti password yang tertulis di dokumentasi sama saja dengan pintu terbuka.

---

## 0. Akun yang aktif sekarang

Username: **`owner`** · nama: **Pemilik Coffee Service** · peran: OWNER

Username dan nama bisa diubah kapan saja lewat **Pengguna → Ubah** (§5). Tidak ada password di dokumentasi ini — password hanya diketahui pemilik akun dan bisa direset lewat §9.

---

## 1. Peran

| Peran | Bisa melakukan | Tidak bisa |
|---|---|---|
| **OWNER** (pemilik) | Semua: transaksi, menu, kas, laporan, export, asisten AI, **kelola akun**, lihat HPP & laba | — |
| **KASIR** (karyawan) | Catat penjualan, batalkan transaksi (dengan alasan), catat kas masuk/keluar, asisten AI, lihat laporan harian | Kelola akun, ubah menu, export data, hapus data |

Ditegakkan **di server**, bukan hanya disembunyikan di tampilan. Memanggil API langsung tetap ditolak (`403`).

Diuji langsung ke API produksi sebagai akun KASIR:

| Endpoint | Hasil |
|---|---|
| `GET /users` | **403** |
| `POST /products` | **403** |
| `GET /exports` | **403** |
| `GET /cash-entries` | 200 (kasir memang mencatat kas) |

### Celah yang masih ada: HPP terbaca lewat API

Di tampilan, HPP dan laba disembunyikan untuk kasir (`isOwner`), **tetapi** nilai itu masih ikut di respons API: `GET /products` menyertakan `hpp`, dan laporan harian menyertakan `hpp` serta `grossProfit`.

Artinya kasir yang membuka DevTools browser bisa melihat margin. **Belum diperbaiki** karena mengubah bentuk respons berisiko memunculkan "Rp NaN" di laporan, dan itu tidak layak dilakukan menjelang demo.

Perbaikan yang disarankan (dicatat sebagai P1 di `docs/PROGRESS-2026-12-04.md`):

1. `GET /products` — hilangkan `hpp` bila `req.user.role !== 'OWNER'`
2. Laporan harian & rekap — hilangkan `hpp`, `grossProfit`, `unitHpp` untuk non-OWNER
3. Pastikan `RecapPage.jsx` dan `DailyPage.jsx` tidak membaca field itu pada jalur non-OWNER

Dampak praktis sekarang: **kecil** — kasir perlu sengaja membuka DevTools. Tetap dicatat agar tidak diklaim sebagai sudah aman.

---

## 2. Membuat akun pemilik pertama

Dari folder `backend`, di laptop yang punya akses database:

```bash
npm run user:create-owner -- --username=<username> --name="<nama pemilik>"
```

Keluaran:

```
Dibuat akun OWNER:
  id        : 1008
  username  : <username>
  nama      : <nama pemilik>
  peran     : OWNER
  password  : ****-****-****-****  (dibuat otomatis)
```

- Password **acak 16 karakter**, dikelompokkan 4 huruf agar mudah diketik di HP
- Tanpa karakter yang mudah tertukar: `0/O`, `1/l/I` tidak dipakai
- **Ditampilkan sekali** — simpan sebelum menutup terminal
- Kalau akun itu sudah ada, perintah yang sama akan **memperbarui** password dan memastikan perannya OWNER

Ingin password sendiri? Tambahkan `--password=...`. Tetapi hindari menerapkannya di command line mesin bersama — perintahnya tersimpan di riwayat shell.

---

## 3. Membuang akun demo

Akun demo dari `seed.js` bernama `owner` dan `kasir`. Menghapusnya **tidak** menghilangkan riwayat: semua transaksi, pembatalan, entri kas, dan log AI yang dibuat akun itu dipindahkan dulu ke akun pemilik baru.

```bash
npm run user:create-owner -- --username=<username> --name="<nama pemilik>" --remove-demos --yes
```

```
  ✓ @owner dihapus — riwayat dialihkan ke @pemilik
    1 transaksi · 4 pembatalan · 0 entri kas · 90 log AI
  ✓ @kasir dihapus — riwayat dialihkan ke @pemilik
    3 transaksi · 0 pembatalan · 1 entri kas · 0 log AI
```

Penghapusan butuh `--yes`. Tanpa itu skrip berhenti dan hanya melaporkan rencananya.

---

## 4. Membuat akun karyawan

Lewat aplikasi, login sebagai OWNER:

1. Buka **Pengguna**
2. Klik **Tambah Akun**
3. Isi nama, username, password, peran (**Kasir** untuk barista)
4. Simpan

Lewat API (kalau perlu otomatis):

```bash
curl -X POST https://coffee-service-api.vercel.app/api/v1/users \
  -H "Authorization: Bearer <token-owner>" \
  -H "Content-Type: application/json" \
  -d '{"name":"Barista 1","username":"barista1","password":"...","role":"KASIR"}'
```

Aturan username: huruf kecil, angka, titik, underscore. 3–30 karakter.

**Satu akun per orang.** Jangan berbagi akun kasir — kalau berbagi, riwayat transaksi tidak bisa dipakai untuk mengetahui siapa yang mencatat apa.

---

## 5. Mengubah nama, username, dan peran

Nama yang salah ketik atau username yang keliru **tidak perlu membuat akun baru**.

1. Login sebagai OWNER
2. Buka **Pengguna**
3. Klik **Ubah** pada akun yang dituju
4. Ubah **Nama**, **Username**, atau **Peran**
5. Klik **Simpan**

✅ **Yang harus terlihat:** nama dan `@username` di daftar langsung berubah.

Hal yang perlu diketahui:

| Hal | Perilaku |
|---|---|
| **Username** | Dipakai untuk login. Kalau diubah, karyawan harus login memakai username baru; password tetap sama |
| **Username bentrok** | Ditolak dengan pesan "Username sudah dipakai" — tidak ada dua akun berusername sama |
| **Sesi yang sedang aktif** | Tidak terputus. Token menyimpan id akun, bukan username, jadi tidak perlu login ulang |
| **Mengubah nama di laporan lama** | Nama **ikut berubah di seluruh riwayat**, karena laporan membaca data akun, bukan salinan nama |
| **Mengubah peran sendiri** | Ditolak — mencegah pemilik terakhir kehilangan akses kelola akun |

Lewat API: `PATCH /api/v1/users/:id` dengan `{ "name": "...", "username": "...", "role": "OWNER" }`.

---

## 6. Mengganti password

### Password orang lain (pemilik mereset karyawan)

**Pengguna** → klik akun → **Ubah Password** → isi password baru → Simpan.

Password lama langsung tidak berlaku; karyawan tidak perlu login ulang kalau sesinya masih aktif, tetapi login berikutnya wajib memakai password baru.

### Password sendiri

**Pengguna** → akun sendiri → isi password lama dan password baru.

Lewat API: `PATCH /api/v1/auth/password` dengan `{ currentPassword, newPassword }`.

---

## 7. Menonaktifkan akun

Untuk karyawan yang berhenti. **Pengguna** → klik akun → matikan **Status aktif**.

- Akun tidak bisa login (`401`), tetapi riwayatnya utuh dan namanya tetap muncul di laporan lama
- Bisa diaktifkan kembali kapan saja

Ini **lebih baik daripada menghapus**, karena laporan historis tetap menyebut nama orang yang benar. Kalau akun dihapus, jejaknya harus dialihkan ke orang lain dan laporan lama jadi tidak akurat.

---

## 8. Yang tidak bisa dilakukan siapa pun

| Larangan | Alasan |
|---|---|
| Menonaktifkan akun sendiri | Bisa mengunci diri sendiri dari sistem |
| Menurunkan peran sendiri dari OWNER ke KASIR | Sama — bisa menghilangkan akses kelola akun secara permanen |
| Menghapus akun lewat aplikasi | Menjaga jejak audit; gunakan nonaktifkan |
| Mengubah password orang lain tanpa jadi OWNER | Dicek di server (`ownerOnly`) |

Secara praktis selalu tersisa minimal satu OWNER aktif, karena akun sendiri tidak bisa dinonaktifkan atau diturunkan perannya.

---

## 9. Kalau pemilik lupa password

Tidak ada fitur "lupa password" lewat email (belum ada layanan email). Pemulihan dilakukan dari laptop yang punya akses database:

```bash
cd backend
npm run user:create-owner -- --username=<username> --name="<nama pemilik>"
```

Perintah ini menimpa password akun tersebut dengan password baru yang dicetak di terminal. Tidak menghapus data apa pun.

Kalau semua akun OWNER tidak bisa diakses, jalankan perintah yang sama dengan username baru, lalu nonaktifkan akun lama lewat aplikasi.

---

## 10. Daftar periksa keamanan sebelum diserahkan ke UMKM

- [x] Akun demo (`owner`, `kasir`) sudah dihapus
- [ ] Password pemilik diganti dari yang tercetak di terminal
- [ ] HPP tidak lagi terbaca kasir lewat API (celah di §1, P1)
- [ ] Setiap karyawan punya akun sendiri
- [ ] `JWT_SECRET` di Vercel bukan nilai contoh
- [ ] Repository tetap publik **tanpa** password tertulis di dokumentasi
- [ ] `.env` tidak pernah di-commit (sudah masuk `.gitignore`)
- [ ] File Excel asli UMKM (`konteks/`) tidak masuk repo

---

## 11. Kenapa seed tidak lagi memakai password tetap

`prisma/seed.js` dulu membuat `owner/owner123` dan `kasir/kasir123`, dan password itu tertulis di README. Siapa pun yang membaca repo bisa masuk ke aplikasi produksi kalau seed pernah dijalankan di sana.

Sekarang:

- Password seed **dibuat acak** dan dicetak sekali, atau diambil dari `SEED_PASSWORD`
- `--skip-users` untuk menyentuh data contoh tanpa membuat akun sama sekali
- Seed mencetak pengingat untuk memakai `user:create-owner` bila tujuannya produksi

Seed tetap berguna untuk pengembangan lokal: `SEED_PASSWORD=dev12345 npm run db:seed`.
