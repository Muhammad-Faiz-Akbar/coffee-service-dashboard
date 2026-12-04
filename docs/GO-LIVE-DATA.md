# Go-Live Data: dari Data Dummy ke Data Asli

Panduan untuk hari ketika aplikasi mulai dipakai sungguhan: menghapus data contoh, memasukkan data nyata, dan memastikan laporan tetap benar.

**Prasyarat:** backend sudah terhubung ke database yang benar (`npm run db:report` menampilkan angka, `curl .../api/v1/health` → `"db":"ok"`).

---

## 0. Baca dulu: apa arti "data asli" di aplikasi ini

Aplikasi ini menyimpan **transaksi per kejadian**: tanggal, jam, item, qty, harga, metode bayar. Bukan rekap bulanan.

Artinya ada dua jenis "data asli" yang berbeda perlakuan:

| Jenis | Contoh | Bisa dimasukkan? |
|---|---|---|
| **Transaksi per hari** | catatan kasir: "1 Nov 09:06, Lemon Tea ×1, Tunai" | ✅ ya, lewat impor CSV |
| **Rekap bulanan** | Excel UMKM: "Agustus: 440 cup, omzet 7.227.000" | ❌ jangan dimasukkan sebagai satu transaksi |

**Kenapa rekap bulanan tidak boleh diimpor sebagai transaksi tunggal?** Karena akan merusak semua laporan: dashboard menghitung omzet *per hari*, membandingkan periode, dan mencari menu terlaris. Satu transaksi Rp7 juta di tanggal 1 Agustus membuat grafik harian melonjak palsu dan rata-rata per transaksi jadi tidak masuk akal.

**Rekomendasi:**

- Kalau UMKM punya catatan penjualan **harian/per transaksi** → impor lewat CSV (§3).
- Kalau hanya punya **rekap bulanan** → jangan diimpor ke aplikasi. Simpan Excel-nya sebagai arsip, lalu mulai catat transaksi nyata dari hari ini. Analisis historis bulanan tetap bisa dijelaskan dari notebook Data Science yang sudah ada.

---

## 1. Cadangkan dulu (jangan dilewati)

Sebelum menghapus apa pun, ekspor seluruh data yang ada:

1. Login sebagai `owner`
2. Buka **Export Data**
3. Rentang: dari tanggal paling awal sampai hari ini
4. Format **Excel (.xlsx)**, centang **semua** isi data
5. Unduh, simpan di dua tempat (laptop + Google Drive)

File ini adalah satu-satunya jalan pulang kalau ada yang salah. **Tanpa backup, penghapusan tidak bisa dibatalkan.**

---

## 2. Hapus data dummy

Data dummy dikenali dari `clientId` berawalan `seed-`. Transaksi yang dicatat lewat aplikasi selalu memakai UUID, jadi **tidak akan ikut terhapus**.

### 2a. Lihat dulu apa yang akan dihapus (aman, tidak menghapus apa pun)

```bash
cd backend
npm run db:purge-demo
```

Contoh keluaran:

```
Isi database sekarang:
  Transaksi DUMMY (seed)   : 852  (0 dibatalkan)  Rp19.079.000
  Transaksi ASLI           : 4
  Kas DUMMY (seed)         : 16 entri  Rp7.103.332
  Kas ASLI                 : 1

--- DRY RUN: belum ada yang dihapus ---
Yang AKAN dihapus: 852 transaksi dummy
```

### 2b. Perhatikan entri kas

Entri kas hasil seed adalah **biaya operasional bulanan dari Excel** (gaji, listrik, PDAM, sewa) untuk Agustus–November.

- Kalau transaksi penjualan dihapus tetapi biaya ini **dibiarkan**, laporan akan menampilkan pengeluaran tanpa pemasukan → saldo minus besar yang menyesatkan.
- Jadi: kalau ingin bersih total, hapus juga dengan `--include-cash`.
- Kalau ingin menyimpan angka biaya asli dari Excel, catat dulu angkanya, lalu masukkan ulang lewat halaman **Kas**.

### 2c. Jalankan penghapusan

```bash
npm run db:purge-demo -- --yes                  # transaksi saja
npm run db:purge-demo -- --yes --include-cash   # transaksi + kas
```

### 2d. Pastikan

```bash
npm run db:report
```

Yang diharapkan: `Transaction 0` (atau hanya transaksi asli), `Product 18` tetap utuh, akun tetap ada.

> **Menu dan akun tidak pernah dihapus.** Yang dihapus hanya transaksi dan (opsional) entri kas.

---

## 3. Masukkan data asli

### Format file

Pakai **format CSV yang sama dengan hasil Export aplikasi**, jadi kamu bisa memindahkan data antar-database tanpa mengubah apa pun.

Header yang diharapkan:

```
Tanggal,Jam,Kode,Kasir,Metode Bayar,Menu,Qty,Harga,Subtotal,Status,Catatan
```

Contoh baris:

```csv
2026-11-01,09:06,TRX-261101-0001,Kasir 1,Tunai,Lemon Tea,1,17000,17000,Selesai,
```

Yang benar-benar dipakai: **Tanggal, Jam, Kode, Metode Bayar, Menu, Qty, Status**.
`Harga` dan `Subtotal` diabaikan — dihitung ulang dari data menu, supaya file tidak bisa dipakai memalsukan harga.

Aturan:

- Beberapa baris dengan **Tanggal + Jam + Kode sama** digabung jadi **satu transaksi** dengan beberapa item. Ini cara mencatat satu struk berisi 2 minuman.
- `Status` **Dibatalkan** dilewati (tidak diimpor).
- `Metode Bayar`: `Tunai` / `QRIS` / `Transfer`.
- Nama menu harus **sama** dengan yang ada di halaman Menu & Harga.

### Langkah

```bash
cd backend

# 1. Periksa dulu — tidak menyimpan apa pun
npm run db:import -- data-transaksi.csv

# 2. Kalau ringkasannya sudah benar, simpan
npm run db:import -- data-transaksi.csv --yes
```

Contoh keluaran pemeriksaan:

```
Ringkasan file:
  baris data            : 32
  dibatalkan (dilewati) : 0
  tidak valid           : 0
  transaksi siap impor  : 27
  sudah ada (dilewati)  : 0
  rentang tanggal       : 2026-11-01 s/d 2026-11-05
  total nilai           : Rp596.000
  kasir                 : Kasir 1 (@kasir)
```

### Aman diulang

Impor mengecek **dua kunci**: `clientId` impor dan `code` transaksi. Menjalankan file yang sama dua kali tidak menggandakan data — yang kedua akan dilaporkan sebagai "sudah ada (dilewati)".

### Kalau ada menu yang tidak dikenal

```
⚠ Menu berikut tidak ada di database:
   "Es Kopi Susu" (12 baris)
```

Tambahkan menu itu dulu di **Menu & Harga** (nama harus sama persis), lalu ulangi. Atau paksa lewati dengan `--allow-missing` — tetapi baris itu **tidak akan masuk**, jadi laporan akan kurang.

---

## 4. Verifikasi setelah go-live

### Di aplikasi

1. **Dashboard** → pilih "Hari ini" → angka harus sesuai transaksi yang baru dicatat
2. **Rekap Harian** → cek satu tanggal yang kamu tahu isinya
3. **Export Data** → unduh ulang, bandingkan dengan CSV yang kamu impor
4. **Asisten AI** → tanya "berapa penjualan hari ini" → jawabannya harus sama dengan dashboard

### Di terminal

```bash
cd backend
npm run db:report
```

Total per bulan harus sesuai dengan yang kamu impor. Kalau mengimpor data November, angka November di laporan harus sama dengan total di file CSV.

---

## 5. Setelah go-live

Beberapa hal yang perlu disesuaikan karena data dummy sudah tidak ada:

| Hal | Dampak | Tindakan |
|---|---|---|
| **Prediksi penjualan** | Model dilatih dari data dummy | Latih ulang setelah 4–6 minggu data asli terkumpul (`backend/scripts/export-training-data.js` → `training/prepare_data.py` → `train_forecast.py`) |
| **Metrik di README** | Masih menyebut data dummy | Update setelah model dilatih ulang |
| **Menu & HPP** | Masih dari Excel | Cocokkan harga terkini dengan pemilik |
| **Akun** | Akun demo sudah dihapus | Buat akun karyawan lewat menu Pengguna — panduan `docs/ACCOUNTS.md` |

---

## 6. Akun

Akun demo (`owner`, `kasir`) sudah dihapus dan diganti akun pemilik sungguhan. Pemilik bisa membuat akun karyawan, mengganti password siapa pun, mengubah peran, dan menonaktifkan akun. Panduan: `docs/ACCOUNTS.md`.

---

## 7. Urutan singkat (ringkasan satu layar)

```
1. Export Excel semua data          ← WAJIB, ini satu-satunya backup
2. npm run db:purge-demo            ← lihat dulu
3. npm run db:purge-demo -- --yes   ← hapus transaksi dummy
   (tambah --include-cash bila mau bersih total)
4. npm run db:import -- file.csv    ← periksa
5. npm run db:import -- file.csv --yes
6. npm run db:report                ← pastikan angkanya masuk akal
7. Buka aplikasi, cek Dashboard & Rekap Harian
```

---

## 8. Kalau ada yang salah

| Gejala | Penyebab | Solusi |
|---|---|---|
| `Transaction 0` padahal baru impor | file tidak tersimpan / salah DB | cek `DATABASE_URL` di `.env` |
| Semua baris "menu tidak dikenal" | nama menu beda | samakan nama di Menu & Harga |
| Tanggal bergeser 1 hari | jam transaksi dekat tengah malam | ingat: batas hari adalah **WIB**, bukan UTC |
| Laporan kosong setelah impor | rentang tanggal di dashboard tidak mencakup data | pilih rentang yang sesuai |
| Data dobel | file diimpor dengan `code` berbeda | hapus lewat Riwayat Transaksi (void) atau bersihkan dengan `db:purge-demo` bila semuanya masih dummy |
