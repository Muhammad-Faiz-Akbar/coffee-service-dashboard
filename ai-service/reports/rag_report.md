# Laporan RAG (Retrieval-Augmented Generation)

> Dibuat otomatis oleh `training/build_kb_index.py` pada 2026-12-04T00:48:05Z.

## Korpus pengetahuan

- Sumber: `data/kb/knowledge.json` (versi 2026-12-04)
- Basis: Wawancara pemilik 24 Okt 2026, rekap Excel UMKM Ags–Nov 2026, analisis Data Science, README aplikasi
- Jumlah chunk: **30**
- Model embedding: **local** (2048 dimensi)
- Index FAISS: dibuat (`models/kb.faiss`)

## Evaluasi retrieval

30 pertanyaan uji (`training/data/rag_eval.jsonl`), setiap pertanyaan punya satu chunk yang relevan.

| Metrik | Nilai |
|---|---|
| hit@1 | **1.0000** |
| hit@3 | **1.0000** |
| MRR | **1.0000** |

## Rincian per pertanyaan

| Pertanyaan | Chunk diharapkan | Top-3 hasil | hit@1 |
|---|---|---|---|
| berapa harga es sanger cees | menu-kopi | menu-kopi, pemesanan-besar, menu-margin-rendah | ✅ |
| jam berapa paling ramai | jam-operasional | jam-operasional, strategi-omzet, data-dummy | ✅ |
| menu apa yang paling laris | menu-terlaris | menu-terlaris, strategi-omzet, menu-margin-rendah | ✅ |
| berapa biaya sewa dan gaji barista | biaya-tetap | biaya-tetap, definisi-laba, profil-toko | ✅ |
| apa itu hpp | definisi-hpp | definisi-hpp, hak-akses, definisi-laba | ✅ |
| bagaimana cara membatalkan transaksi | void-transaksi | void-transaksi, cara-pesan, data-dummy | ✅ |
| bisa ekspor data ke excel | export-data | export-data, data-dummy, privasi-data | ✅ |
| siapa saja yang boleh lihat hpp | hak-akses | hak-akses, definisi-hpp, definisi-laba | ✅ |
| berapa cup minimal supaya balik modal | bep | bep, pemesanan-besar, definisi-hpp | ✅ |
| menu mana yang tidak laku | menu-margin-rendah | menu-margin-rendah, menu-terlaris, menu-nonkopi | ✅ |
| apa bedanya saldo bersih dan laba kotor | definisi-laba | definisi-laba, hak-akses, menu-terlaris | ✅ |
| akun instagram coffee service apa | kontak | kontak, profil-toko, fasilitas | ✅ |
| kalau internet mati apakah transaksi hilang | offline | offline, void-transaksi, cara-pesan | ✅ |
| data dummy di aplikasi itu apa | data-dummy | data-dummy, offline, privasi-data | ✅ |
| saran promo untuk jam sepi | promo | promo, strategi-omzet, jam-operasional | ✅ |
| menu non kopi apa saja | menu-nonkopi | menu-nonkopi, menu-kopi, menu-terlaris | ✅ |
| cara menambah akun kasir baru | kelola-pengguna | kelola-pengguna, cara-pesan, hak-akses | ✅ |
| berapa omzet per hari bulan september | tren-penjualan | tren-penjualan, bep, rekap-periode | ✅ |
| menu dengan margin paling tinggi | menu-margin-tinggi | menu-margin-tinggi, menu-margin-rendah, strategi-omzet | ✅ |
| apa yang bisa ditanyakan ke asisten ai | asisten-ai | asisten-ai, hak-akses, tren-penjualan | ✅ |
| kapan saya bisa datang beli kopi | jam-operasional | jam-operasional, privasi-data, menu-kopi | ✅ |
| uang yang keluar tiap bulan buat apa aja | biaya-tetap | biaya-tetap, data-dummy, komplain | ✅ |
| kalau listrik mati transaksi saya aman gak | offline | offline, void-transaksi, cara-pesan | ✅ |
| berapa minimal jualan biar gak rugi | bep | bep, definisi-laba, pemesanan-besar | ✅ |
| bisa unduh laporan buat arsip | export-data | export-data, definisi-hpp, definisi-laba | ✅ |
| kopi apa yang paling nguntungin | menu-margin-tinggi | menu-margin-tinggi, menu-nonkopi, menu-kopi | ✅ |
| bedanya pemilik sama kasir apa | hak-akses | hak-akses, kelola-pengguna, pemesanan-besar | ✅ |
| ada gak promo buat mahasiswa | promo | promo, menu-margin-rendah, profil-toko | ✅ |
| saya lupa sandi akun | kelola-pengguna | kelola-pengguna, privasi-data, kontak | ✅ |
| mau pesan banyak buat acara kantor | pemesanan-besar | pemesanan-besar, cara-pesan, menu-terlaris | ✅ |

## Catatan metodologi (jujur)

- Sebelum tag diperkaya sinonim domain, evaluasi yang sama menghasilkan **hit@1 0,833** (5 dari 30 gagal). Kegagalannya semuanya parafrase yang tidak berbagi kata dengan chunk, misalnya "kalau listrik mati transaksi saya aman gak" (chunk `offline`) dan "berapa minimal jualan biar gak rugi" (chunk `bep`).
- Tag pada `knowledge.json` lalu diperkaya kata-kata yang benar-benar dipakai UMKM ("uang keluar", "listrik mati", "nguntungin", "unduh", "sandi"). Setelah itu skor menjadi 1,000.
- **Karena penyempurnaan tag dilakukan setelah melihat kegagalan evaluasi, angka 1,000 bukan estimasi bersih.** Untuk pertanyaan baru dari pengguna nyata, perkiraan yang lebih aman ada di kisaran 0,83–1,00. Angka 0,833 adalah baseline sebelum penyempurnaan.
- Embedding `local` bersifat leksikal; sinonim yang tidak pernah muncul di korpus tetap tidak akan tertangkap. Jalur `gemini` (`text-embedding-004`) dirancang untuk menutup celah ini.

## Cara memakai ulang

- Embedding `local` memakai feature hashing TF-IDF 2048 dimensi: deterministik dan offline, cocok untuk free tier.
- Embedding `gemini` (`text-embedding-004`) dipakai dengan membangun ulang index: `EMBEDDING_PROVIDER=gemini python -m training.build_kb_index` saat API key tersedia.
- Saat serving, penyedia embedding query harus sama dengan penyedia index. Ini dicek lewat `models/kb_meta_<provider>.json`; bila tidak cocok, layanan jatuh ke index `local`.
