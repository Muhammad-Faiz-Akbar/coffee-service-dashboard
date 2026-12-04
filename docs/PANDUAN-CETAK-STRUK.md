# Panduan Cetak Struk — Printer Bluetooth RPP02N

Untuk kasir dan pemilik Coffee Service. Printer: **Rongta RPP02N** (thermal, kertas **58 mm**), tersambung ke **HP/tablet Android** lewat Bluetooth.

Cara kerjanya: aplikasi Coffee Service membuat struk, lalu membuka **dialog cetak Android**. Aplikasi kecil **RawBT** meneruskan struk itu ke printer lewat Bluetooth.

```
Coffee Service ──► dialog cetak Android ──► RawBT ──► Bluetooth ──► RPP02N
```

---

## A. Persiapan (sekali saja, ±10 menit)

Lakukan di **HP yang dipakai kasir**.

### 1. Pasangkan printer ke HP
1. Isi kertas thermal 58 mm, lalu nyalakan printer (tekan lama tombol power sampai lampu menyala).
2. Di HP buka **Setelan → Bluetooth**, nyalakan, lalu pilih **Pasangkan perangkat baru**.
3. Pilih nama printer (biasanya diawali **RPP02N** atau **RPP02**).
4. Bila diminta PIN, coba **0000**, lalu **1234**.
5. Printer kini tampil di daftar **Perangkat tersambung/tersimpan**.

### 2. Pasang aplikasi RawBT
1. Buka **Play Store**, cari **RawBT**, lalu pasang. Pilih aplikasi dengan ikon printer kecil dan nama sejenis *"RawBT print service"*.
2. Buka RawBT, lalu izinkan akses **Bluetooth / Perangkat sekitar** bila diminta.
3. Di pengaturan RawBT, pilih koneksi **Bluetooth**, lalu pilih printer **RPP02N** yang sudah dipasangkan.
4. Atur **lebar kertas 58 mm**.
5. Tekan tombol **tes cetak** di RawBT. Bila struk tes keluar, printer siap.

> Nama menu di RawBT bisa sedikit berbeda antarversi. Yang penting: koneksi **Bluetooth**, printer **RPP02N**, kertas **58 mm**.

### 3. Aktifkan layanan cetak RawBT di Android
1. Buka **Setelan → Perangkat tersambung → Preferensi sambungan → Pencetakan**. Di sebagian HP, menu ini ada di **Setelan → Pencetakan** atau dicari dengan kata "cetak".
2. Pilih **RawBT** dan pastikan **Aktif**.

### 4. Atur isi struk (pemilik, sekali saja)
1. Login sebagai **pemilik**, lalu buka menu **Pengaturan Struk**.
2. Isi **Alamat**, **Kontak** (mis. WhatsApp atau IG), dan **Teks bawah**.
3. Atur **Logo struk**. Logo Coffee Service tercetak di atas struk, sekitar 2 × 2 cm.
   - **Ganti logo:** pilih gambar (JPG, PNG, atau WebP). Logo otomatis diubah menjadi hitam-putih, karena printer thermal hanya mencetak hitam, dan tepi kosongnya dipotong.
   - **Ketebalan hitam:** geser ke kanan bila logo terlalu tipis atau pudar, ke kiri bila terlalu gelap atau menggumpal.
   - **Pakai logo bawaan:** kembali ke logo Coffee Service.
   - Hilangkan centang **Cetak logo** untuk mencetak **Nama toko** sebagai teks.

   Logo paling bagus memakai latar putih atau transparan.
4. Tekan **Simpan pengaturan**. Pengaturan ini berlaku untuk semua HP kasir.
5. Tekan **Cetak uji**. Di dialog cetak, pilih printer **RawBT**, lalu tekan tombol cetak. Struk contoh harus keluar dari RPP02N.

Bila struk contoh keluar rapi, persiapan selesai.

---

## B. Mencetak struk setiap transaksi

### Cara biasa (dengan pratinjau)
1. Catat pesanan seperti biasa di halaman **Penjualan**.
2. Untuk **Tunai**, isi **Uang diterima** (atau ketuk *Uang pas / 20rb / 50rb / 100rb*) supaya **kembalian** tercetak di struk.
3. Tekan **Simpan Transaksi**.
4. Di notifikasi *"Transaksi tersimpan"*, tekan **Cetak struk**. Notifikasi tampil ±10 detik.
5. Pratinjau struk muncul dan sudah terisi otomatis. Bila perlu, tambahkan:
   - **Nama pelanggan**
   - **Catatan tambahan** (mis. "Pesanan dibungkus")

   Isian ini hanya untuk struk dan tidak mengubah data transaksi.
6. Tekan **Cetak**. Di dialog cetak Android, pastikan printer **RawBT** terpilih (biasanya sudah terpilih dari pemakaian sebelumnya), lalu tekan **tombol cetak**.

### Cara cepat (langsung cetak)
Di panel pesanan, centang **"Langsung cetak struk setelah simpan"**. Setiap kali **Simpan Transaksi** ditekan, dialog cetak langsung terbuka tanpa pratinjau. Kasir cukup menekan tombol cetak.

Pilihan ini tersimpan **per HP**. Hilangkan centang bila ingin kembali ke cara biasa.

### Mencetak ulang struk
- **Kasir:** di halaman **Penjualan**, bagian **Transaksi hari ini**, ketuk transaksinya lalu tekan **Cetak struk**.
- **Pemilik:** buka **Riwayat Transaksi**, ketuk transaksinya, lalu tekan **Cetak ulang struk**. Struk transaksi yang sudah dibatalkan tercetak dengan tanda **\*\*\* DIBATALKAN \*\*\***.

---

## C. Isi struk

```
         [ LOGO COFFEE SERVICE ]
           Banda Aceh
       IG @coffeeservice
--------------------------------
No             TRX-261204-3B9055
Waktu           04/12/2026 21:34
Pelanggan                   Andi
--------------------------------
Ice Sanger Cees
  2 x 18.000              36.000
Ice Long Black
  1 x 15.000              15.000
--------------------------------
TOTAL (3 item)          Rp51.000
Bayar (Tunai)          Rp100.000
Kembali                 Rp49.000

   Terima kasih sudah mampir!
```

- Untuk **QRIS/Transfer**, baris bayar hanya menulis metodenya, tanpa kembalian.
- Saat internet putus, transaksi tetap bisa dicetak. Nomornya tertulis **MENUNGGU SINKRON** karena nomor resmi baru dibuat setelah transaksi terkirim ke server.

---

## D. Kalau ada masalah

| Masalah | Coba ini |
|---|---|
| Printer tidak muncul di RawBT | Pastikan printer menyala dan sudah **dipasangkan** di Setelan Bluetooth (langkah A.1). Matikan lalu nyalakan Bluetooth HP. |
| Di dialog cetak tidak ada pilihan RawBT | Layanan cetak RawBT belum aktif (langkah A.3). |
| Struk terlalu kecil atau terlalu besar | Di dialog cetak, pilih **ukuran kertas 58 mm / Roll 58 mm** bila tersedia. Pastikan lebar kertas di RawBT **58 mm**. |
| Kertas keluar panjang dan kosong | Di pengaturan RawBT, cari opsi pemotongan atau penghapusan ruang kosong; nama opsinya bisa berbeda antarversi. |
| Struk keluar tapi tulisan pudar | Baterai printer lemah; isi daya. Pastikan sisi kertas yang mengilap menghadap kepala cetak. |
| Tombol "Cetak struk" di notifikasi sudah hilang | Cetak ulang dari **Transaksi hari ini** (bagian B). |
| Nama toko atau alamat salah | Pemilik mengubahnya di **Pengaturan Struk**. |
| Memakai iPhone | Belum didukung untuk printer Bluetooth ini. Gunakan HP Android. |

---

## E. Ringkasan satu menit

1. **Sekali saja:** pasangkan RPP02N di Bluetooth HP, pasang dan atur **RawBT** (Bluetooth, RPP02N, 58 mm), lalu aktifkan layanan cetak RawBT.
2. **Pemilik:** isi **Pengaturan Struk**, lalu tekan **Cetak uji**.
3. **Setiap transaksi:** **Simpan Transaksi**, lalu **Cetak struk**, lalu **Cetak**, lalu tombol cetak di dialog Android.
4. Ingin lebih cepat? Centang **"Langsung cetak struk setelah simpan"**.
