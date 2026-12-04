# Naskah Video Presentasi — Coffee Service (A26-CS276)

Durasi total **10 menit**. Dipakai bersama `docs/SLIDE-OUTLINE.md`. Setiap anggota tampil dengan wajah di segmennya sendiri; layar demo boleh ditampilkan berdampingan (picture-in-picture).

Teks dalam kutipan (`>`) adalah yang diucapkan. Teks biasa adalah arahan tindakan. Pembagian anggota mengikuti peran di Project Plan, jadi **silakan ditukar** sesuai siapa yang paling siap.

| # | Waktu | Segmen | Pembicara | Slide |
|---|---|---|---|---|
| 1 | 0:00–1:15 | Pembukaan & latar belakang | Firas Razin Fauzani | 1–2 |
| 2 | 1:15–2:45 | Masalah & perbandingan | Fayyadh Tajuzzaman | 3–4 |
| 3 | 2:45–4:45 | Demo kasir | Westindo Lie | 5–6 |
| 4 | 4:45–6:15 | Demo dashboard & rekap | Novendy Farhanudin | 7 |
| 5 | 6:15–8:15 | Demo AI | Muhammad Faiz Akbar | 8 |
| 6 | 8:15–10:00 | Pengujian, keterbatasan, rencana, penutup | Mifthahul Siddiq | 9–12 |

## Persiapan sebelum merekam

- [ ] Buka https://coffee-service-dashboard.vercel.app di dua tab: akun kasir dan akun pemilik. Login dilakukan **sebelum** merekam supaya password tidak terekam.
- [ ] Buka https://coffee-service-ai.vercel.app/docs untuk cadangan.
- [ ] Siapkan tangkapan layar setiap langkah demo (lihat Lampiran Project Brief) untuk dipakai bila jaringan bermasalah.
- [ ] Tutup notifikasi, sembunyikan bookmark, dan pastikan tidak ada nomor HP atau token di layar.
- [ ] Rentang tanggal rekap yang dipakai: **Agustus–November 2026** (data hari ini bisa kosong).
- [ ] Asisten AI hanya membaca data **hari ini dan bulan berjalan**. Jangan bertanya soal bulan lain (mis. "Oktober"); jawabannya akan "belum ada penjualan". Pertanyaan di segmen 5 sudah dicoba ke AI service live pada 4 Des 2026.
- [ ] Segmen 3 menambah transaksi dan pengeluaran sungguhan ke database produksi. Setelah merekam, batalkan (void) transaksinya dan hapus entri kasnya, atau rekam di database pengembangan.

---

## Segmen 1 — Pembukaan & latar belakang (Firas, 0:00–1:15)

Slide 1, lalu slide 2.

> Halo, kami tim A26-CS276 dari program Asah 2026. Saya Firas, dari learning path Data Science. Di video ini kami akan menunjukkan aplikasi yang kami bangun untuk Coffee Service, sebuah kedai kopi di Leung Bata, Banda Aceh.
>
> Tim kami terdiri dari enam orang. Westindo dan Novendy dari Full-Stack Web, Fayyadh dan saya dari Data Science, serta Faiz dan Mifthahul dari AI Engineer. Masing-masing akan menjelaskan bagian yang dikerjakannya.
>
> Coffee Service dimiliki oleh Pak Rahmat Farhan. Pelanggannya datang langsung ke toko, memesan dan membayar di kasir, sementara promosinya lewat TikTok dan Instagram. Pada tanggal 24 Oktober kami mewawancarai beliau secara langsung di toko.
>
> Dari wawancara itu kami tahu bahwa penjualan setiap hari direkap secara manual di Google Spreadsheet. Lalu untuk menghitung laba, pemilik membuat file Excel terpisah setiap bulan, berisi HPP, harga jual, gaji barista, listrik, air, dan sewa. Jadi ada dua pekerjaan rekap yang dilakukan berulang kali dengan tangan.
>
> Pemilik juga mengizinkan kami memakai file Excel perhitungan pendapatannya sebagai acuan. Dari file itulah kami mengambil delapan belas menu beserta HPP dan harga jualnya, serta rumus yang dipakai pemilik: pendapatan kotor dikurangi HPP dan biaya operasional sama dengan pendapatan bersih.

## Segmen 2 — Masalah & perbandingan (Fayyadh, 1:15–2:45)

Slide 3.

> Saya Fayyadh, juga dari Data Science. Saat kami tanya masalah mana yang paling penting, jawaban pemilik jelas: rekapan kasir perlu tersimpan otomatis dan bisa dibuka secara online.
>
> Dampaknya ada tiga. Rekap sering harus diulang karena tidak tersimpan. Pemilik tidak bisa melihat penjualan hari itu kalau tidak sedang di toko. Dan setiap kali rekap diulang, ada risiko salah catat.
>
> Indikator keberhasilan juga kami minta dari pemilik sendiri: waktu rekap berkurang, data harian tersimpan tanpa risiko hilang, dan laporan bisa dipantau kapan saja.

Slide 4.

> Kami juga membandingkan dengan aplikasi yang sudah ada. Kasir digital seperti Moka, Majoo, dan Olsera jauh lebih matang dari aplikasi kami. Mereka punya printer struk, manajemen stok, integrasi pembayaran, dan tim dukungan. Tetapi semuanya berlangganan berbayar, dan format laporannya mengikuti aplikasi masing-masing.
>
> Excel gratis dan sudah dikenal, tetapi tidak tersimpan otomatis dan tidak bisa dipantau dari jauh.
>
> Aplikasi kami berada di tengah. Fiturnya lebih sedikit dari POS komersial, tetapi rekapnya meniru tabel Excel yang dipakai pemilik, tanpa biaya langganan, dan dilengkapi asisten AI berbahasa Indonesia.
>
> Sejak awal kami juga menetapkan apa yang tidak dikerjakan: integrasi printer struk dan mesin kasir fisik, manajemen stok bahan baku, dan pembayaran online. Batasan ini kami tulis di Project Plan supaya fokus pada masalah utama, yaitu rekap yang tersimpan otomatis.

## Segmen 3 — Demo kasir (Westindo, 2:45–4:45)

Slide 5 sebentar, lalu pindah ke tab kasir.

> Saya Westindo dari Full-Stack Web. Aplikasi ini terdiri dari tiga bagian: tampilan React, backend Express yang menyimpan data ke database Supabase, dan layanan AI dengan FastAPI. Ketiganya sudah online di Vercel.
>
> Sekarang saya masuk sebagai kasir. Halaman pertama yang muncul adalah halaman penjualan.

**Langkah demo:** ketuk dua menu sampai total **Rp36.000**, pilih metode **Tunai**, ketik **50.000** di kolom uang diterima.

> Seorang pelanggan memesan dua minuman, totalnya tiga puluh enam ribu rupiah. Ia membayar tunai lima puluh ribu. Aplikasi langsung menghitung kembalian: empat belas ribu rupiah. Kasir tidak perlu menghitung sendiri.

**Langkah demo:** tekan **Simpan**, tunjukkan toast berhasil dan transaksi muncul di daftar transaksi terakhir.

> Begitu disimpan, transaksi langsung tercatat di database. Isi keranjang juga tersimpan di perangkat, jadi tidak hilang meskipun halaman tertutup. Kalau internet putus, transaksi masuk antrean dan dikirim lagi otomatis ketika koneksi kembali. Setiap transaksi punya kode unik, jadi tidak akan tercatat dua kali.
>
> Satu hal lagi: akun kasir tidak bisa melihat HPP dan laba. Data itu memang tidak dikirim server ke akun kasir, bukan sekadar disembunyikan di tampilan.

**Langkah demo:** buka halaman **Kas**, pilih **Pengeluaran**, kategori **Bahan Baku**, nominal 25.000, catatan "beli susu", Simpan.

> Selain penjualan, kasir juga mencatat uang keluar di halaman Kas. Misalnya membeli susu dua puluh lima ribu rupiah. Pilih jenis pengeluaran, pilih kategori, isi nominal, lalu simpan. Pengeluaran ini otomatis masuk ke rekap hari itu, sehingga saldo yang dilihat pemilik sudah dikurangi pengeluaran tanpa perlu dihitung ulang.

> 🔁 **Kalimat cadangan bila jaringan lambat atau gagal:** "Koneksi kami sedang lambat, jadi saya tunjukkan tangkapan layar dari percobaan sebelumnya. Di sini terlihat total tiga puluh enam ribu, dibayar lima puluh ribu, dan kembaliannya empat belas ribu." Lalu tampilkan tangkapan layar halaman kasir.

## Segmen 4 — Demo dashboard & rekap (Novendy, 4:45–6:15)

Pindah ke tab pemilik.

> Saya Novendy, juga dari Full-Stack Web. Sekarang kita lihat dari sisi pemilik. Dashboard menampilkan pemasukan, pengeluaran, saldo, laba kotor, jumlah transaksi, dan cup terjual, lengkap dengan perbandingan terhadap periode sebelumnya. Halaman ini memperbarui dirinya sendiri setiap lima belas detik, jadi pemilik bisa memantaunya dari HP.

**Langkah demo:** buka **Rekap**, pilih tab **Bulanan**, rentang Agustus–November. Klik satu baris tanggal untuk membuka Rekap Harian.

> Di halaman Rekap, data bisa dilihat per hari, per lima hari, per minggu, atau per bulan. Saat satu tanggal diklik, muncul rekap harian berbentuk tabel per menu, persis seperti kolom di Excel pemilik.
>
> Untuk memastikan rumusnya benar, kami memasukkan angka penjualan bulanan dari Excel pemilik. Hasilnya, Agustus tujuh juta dua ratus dua puluh tujuh ribu rupiah, sama persis dengan Excel. September, Oktober, dan November juga cocok, untuk omzet dan HPP. Perlu kami jelaskan bahwa rincian per hari masih data dummy yang kami bagi dari total bulanan. Jadi yang terbukti adalah rumusnya, belum pola penjualan harian yang asli.
>
> Data juga bisa diekspor ke Excel atau CSV untuk rentang tanggal mana pun, dan langsung dibuka di Google Sheets. Jadi kalau pemilik masih ingin menyimpan arsip di Spreadsheet seperti dulu, ia tinggal mengunduhnya, tanpa mengetik ulang.
>
> Pemilik juga mengelola sendiri daftar menu, harga, HPP, dan fotonya, serta akun karyawan. Karyawan yang berhenti cukup dinonaktifkan, tidak dihapus, supaya riwayat transaksinya tetap utuh.

> 🔁 **Cadangan:** "Halaman rekap sedang lama dimuat, jadi saya tampilkan hasil yang sudah kami ambil sebelumnya." Tampilkan tangkapan layar Rekap Bulanan dan tabel perbandingan Excel di slide 7.

## Segmen 5 — Demo AI (Faiz, 6:15–8:15)

Buka menu **Asisten AI** di tab pemilik.

> Saya Faiz dari AI Engineer. Fitur AI kami ada tiga: asisten tanya-jawab, ringkasan otomatis, dan prediksi penjualan.

**Langkah demo:** ketik "Berapa penjualan hari ini?" (jawaban akan memuat transaksi Rp36.000 dan pengeluaran Rp25.000 dari segmen 3)

> Pertanyaan pertama soal penjualan. Model klasifikasi kami mengenali enam jenis pertanyaan, dan ini masuk ke jenis tanya penjualan, sehingga jawabannya diambil dari data toko. Terlihat transaksi tiga puluh enam ribu dan pengeluaran yang baru saja dicatat kasir sudah ikut terhitung.

**Langkah demo:** ketik "Bagaimana cara ekspor laporan ke Excel?" lalu tunjuk bagian **sumber** di bawah jawaban.

> Pertanyaan kedua soal operasional. Untuk pertanyaan seperti ini kami memakai RAG, yaitu pencarian di tiga puluh potongan pengetahuan tentang toko dan aplikasi. Di bawah jawaban terlihat sumber yang dipakai, jadi pemilik bisa memeriksa dari mana jawabannya berasal.

**Langkah demo:** ketik "Siapa presiden pertama Amerika?"

> Pertanyaan di luar urusan toko ditolak dengan sopan, sehingga asisten tidak mengarang jawaban.
>
> Di dashboard juga ada ringkasan yang ditulis oleh Gemini dari angka rekap. Kalau kuota Gemini habis, aplikasi tidak error; ringkasan dibuat dari template berdasarkan angka yang sama.
>
> Kami juga melatih model sentimen untuk memisahkan ulasan positif dan negatif. Satu keputusan teknis yang penting: saat aplikasi berjalan, kami tidak memakai scikit-learn. Bobot model kami ekspor lalu dihitung dengan numpy, karena server Vercel dibatasi dua ratus lima puluh megabyte. Kami memastikan hasilnya sama persis dengan scikit-learn pada seluruh tujuh puluh delapan data uji.

> 🔁 **Cadangan bila Gemini atau AI service tidak merespons:** "Layanan AI sedang tidak merespons. Ini justru menunjukkan fallback kami: aplikasi tetap berjalan dan memberi pesan yang jelas. Berikut hasil percobaan sebelumnya." Tampilkan tangkapan layar tiga pertanyaan di atas atau Swagger `/docs`.

## Segmen 6 — Pengujian, keterbatasan, rencana, penutup (Mifthahul, 8:15–10:00)

Slide 9.

> Saya Mifthahul, juga dari AI Engineer. Untuk prediksi penjualan, kami membandingkan Random Forest dan XGBoost dengan sebuah baseline sederhana, yaitu rata-rata empat minggu dikali faktor hari. Hasilnya, baseline justru paling akurat, dengan selisih rata-rata empat puluh delapan ribu enam ratus rupiah per hari. Penyebabnya, data latih baru lima puluh lima hari dan polanya dummy. Karena itu kami belum mengklaim akurasi prediksi. Model ML akan dipasang otomatis kalau nanti mengalahkan baseline dengan data asli.
>
> Hal yang sama berlaku untuk klasifikasi pertanyaan. Di data uji akurasinya sekitar sembilan puluh empat persen, tetapi dengan validasi silang hanya tujuh puluh enam persen, dan angka itulah yang lebih jujur untuk pengguna nyata. Chatbot WhatsApp juga sudah siap di kode, tetapi belum tersambung ke nomor sungguhan.
>
> Untuk pengujian, ada sembilan puluh tujuh tes otomatis di backend, layanan AI, dan frontend yang dijalankan ulang di GitHub Actions setiap kali kode berubah, ditambah sembilan tes database yang dijalankan terpisah. Tes itu memeriksa hal yang penting bagi toko: transaksi yang dikirim dua kali tetap tercatat satu, jumlah nol ditolak dengan pesan yang jelas, HPP dan laba tidak terkirim ke akun kasir, dan kasir tidak bisa mengubah akun karyawan. Kami juga punya skrip yang memeriksa aplikasi, backend, dan layanan AI yang sedang online, dan hasil terakhirnya tujuh belas pemeriksaan lulus tanpa gagal.

Slide 10, lalu slide 11.

> Dokumentasi lengkap ada di repository: cara instalasi, kontrak API, Swagger, penjelasan model, dan panduan kasir dalam bentuk PDF.
>
> Untuk tiga bulan ke depan, rencananya bertahap dan tetap tergantung kesediaan pemilik. Bulan pertama, data dummy dihapus dan kasir mulai mencatat transaksi asli. Bulan kedua, WhatsApp disambungkan dan kami mengukur waktu rekap sebelum dan sesudah memakai aplikasi, supaya manfaatnya bisa dibuktikan dengan angka. Bulan ketiga, model prediksi dilatih ulang dengan data asli, dan hanya dipasang kalau terbukti lebih akurat dari baseline.
>
> Kami sengaja tidak menyebut angka seperti omzet naik sekian persen atau hemat sekian jam, karena hal itu belum kami ukur bersama pemilik. Yang sudah bisa kami buktikan adalah aplikasinya berjalan, datanya tersimpan otomatis, dan rekapnya cocok dengan Excel pemilik.

Slide 12, semua anggota tampil bila memungkinkan.

> Terima kasih kepada Pak Rahmat Farhan dan Coffee Service yang sudah bersedia diwawancarai, juga kepada Advisor kami. Tautan aplikasinya ada di layar. Terima kasih sudah menonton.

---

## Catatan penghitungan

- Jumlah kata yang diucapkan (teks di dalam kutipan, termasuk kalimat cadangan) dihitung dengan perintah di bawah. Kalimat cadangan hanya dipakai bila perlu, jadi naskah utama sedikit lebih pendek.
- Kecepatan bicara santai ±130–150 kata per menit → 10 menit ≈ 1.300–1.500 kata.
- Hitungan 4 Des 2026: **1.329 kata** naskah utama, **1.438 kata** bila semua kalimat cadangan ikut diucapkan.

```bash
grep '^>' docs/VIDEO-SCRIPT.md | sed 's/^> *//; s/[*🔁]//g' | wc -w
```

**Jangan diucapkan:** "omzet naik X%", "hemat X jam", atau klaim dampak lain yang belum diukur bersama UMKM.
