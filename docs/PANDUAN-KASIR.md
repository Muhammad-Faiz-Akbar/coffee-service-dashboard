# Panduan Kasir — Coffee Service

**Untuk barista dan pemilik toko.** Tidak perlu paham komputer.

Alamat aplikasi: **https://coffee-service-dashboard.vercel.app**

---

## Sebelum mulai: simpan alamatnya

1. Buka alamat di atas memakai Chrome di HP
2. Tekan menu titik tiga (⋮) di kanan atas
3. Pilih **Tambahkan ke layar utama**
4. Beri nama **Kasir**

✅ Ikon muncul di layar utama HP. Buka dari situ setiap hari.

⚠️ Jangan pakai mode **Incognito / Penjelajahan Rahasia**. Transaksi yang belum terkirim bisa hilang saat tab ditutup.

---

## Masuk ke aplikasi

1. Buka ikon **Kasir**
2. Isi **Username** dan **Password** yang diberikan pemilik
3. Tekan **Masuk**

✅ Muncul halaman **Penjualan** dengan daftar menu.

⚠️ Setiap orang punya akun sendiri. Jangan memakai akun milik orang lain — riwayat transaksi jadi tidak jelas siapa yang mencatat.

---

## Mencatat pesanan

1. Tekan menu yang dipesan. Tekan lagi kalau pelanggan pesan 2 gelas.
2. Tekan ikon keranjang di bawah untuk melihat pesanan.
3. Periksa jumlah dan totalnya.
4. Pilih **Tunai**, **QRIS**, atau **Transfer**.
5. Tekan **Simpan Transaksi**.

✅ Muncul tulisan **"Transaksi tersimpan"** dan keranjang kembali kosong. Pesanan sudah tercatat.

### Kalau pelanggan bayar lebih (Tunai)

1. Setelah memilih **Tunai**, tekan tombol cepat **Uang pas**, **50rb**, atau **100rb** — atau ketik nominalnya
2. Aplikasi menampilkan **Kembalian**

Contoh: total Rp 36.000, pelanggan memberi Rp 50.000 → layar menampilkan **Kembalian Rp 14.000**.

⚠️ Periksa angka kembalian sebelum menyerahkan uang.

### Mencetak struk

Setelah **Simpan Transaksi**, tekan **Cetak struk** di tulisan "Transaksi tersimpan", lalu **Cetak**. Persiapan printer Bluetooth (sekali saja) dan cara lengkapnya ada di **`docs/PANDUAN-CETAK-STRUK.md`**.

---

## Kalau internet mati atau lemot

**Tetap catat pesanannya.** Jangan menunggu sinyal.

Transaksi disimpan dulu di HP, lalu dikirim sendiri ke server begitu internet kembali. Kamu tidak perlu menekan apa pun.

✅ Tanda **"Menunggu terkirim"** di pojok berarti sudah aman di HP dan akan dikirim otomatis.

⚠️ Jangan menutup aplikasi lewat "Hapus data situs" atau membersihkan riwayat Chrome. Transaksi yang belum terkirim akan hilang.

---

## Membatalkan transaksi yang salah

Hanya untuk pesanan yang benar-benar salah input.

1. Gulir ke bawah di halaman **Penjualan** → daftar **Transaksi hari ini**
2. Tekan transaksi yang salah
3. Pilih **Batalkan**
4. Isi alasannya, misalnya **"Salah tekan menu"**
5. Konfirmasi

✅ Transaksi tetap terlihat, tetapi ditandai **Dibatalkan** dan tidak dihitung dalam penjualan.

⚠️ Transaksi yang sudah dibatalkan tidak bisa dihidupkan lagi. Kalau salah membatalkan, catat ulang pesanannya sebagai transaksi baru.

---

## Melihat hasil hari ini

1. Buka halaman **Dashboard**
2. Pilih **Hari ini**

Yang bisa dibaca:

| Angka | Artinya |
|---|---|
| **Penjualan** | uang masuk dari pesanan |
| **Pengeluaran** | uang keluar yang sudah dicatat |
| **Saldo bersih** | penjualan − pengeluaran |
| **Transaksi** | berapa kali melayani |
| **Cup** | berapa gelas terjual |
| **Rata-rata** | rata-rata belanja per pelanggan |

---

## Mencatat pengeluaran

Untuk belanja bahan, gas, atau biaya lain.

1. Buka **Kas**
2. Pilih **Pengeluaran**
3. Isi keterangan (misalnya **"Beli susu"**) dan nominal
4. Simpan

✅ Saldo bersih di Dashboard langsung berkurang sesuai nominal.

⚠️ Catat pengeluaran di hari yang sama. Kalau ditunda, laporan harian jadi tidak cocok dengan uang di laci.

---

## Kalau ada yang tidak beres

| Yang terjadi | Yang dilakukan |
|---|---|
| Layar putih atau muter terus | Tutup aplikasi, buka lagi. Transaksi yang sudah tersimpan tetap ada |
| "Gagal terhubung ke server" | Internet mati. Tetap catat pesanan, nanti terkirim sendiri |
| Menu yang dicari tidak ada | Menu dinonaktifkan pemilik. Pakai menu lain atau hubungi pemilik |
| Lupa password | Hubungi pemilik. Pemilik bisa mengganti dari menu **Pengguna** |
| Angka di Dashboard aneh | Hubungi pemilik, jangan mengubah apa pun |

**Hubungi pemilik kalau:** ada transaksi yang tidak muncul padahal sudah disimpan, atau aplikasi minta login terus walaupun password benar.

---

## Yang tidak boleh dilakukan

| Jangan | Alasannya |
|---|---|
| Memakai akun orang lain | Riwayat transaksi jadi tidak jelas |
| Membersihkan data Chrome | Transaksi yang belum terkirim hilang |
| Memakai mode Incognito | Sama — data hilang saat tab ditutup |
| Mengubah harga atau menu | Hanya pemilik yang boleh; harga salah membuat laporan salah |
| Membatalkan transaksi untuk koreksi kecil | Pakai hanya kalau memang salah input |

---

## Ringkasan satu menit

```
Buka ikon Kasir  →  Masuk
Tekan menu  →  keranjang  →  pilih bayar  →  Simpan Transaksi
Pelanggan bayar lebih  →  tekan 50rb/100rb  →  beri kembalian
Salah input  →  Transaksi hari ini  →  Batalkan  →  isi alasan
Lihat hasil  →  Dashboard  →  Hari ini
Internet mati  →  tetap catat, terkirim sendiri
```

---

*Coffee Service · A26-CS276 · Asah 2026*
*Kalau ada pertanyaan yang tidak terjawab di sini, hubungi pemilik toko.*
