# HANDOVER — Pekerjaan Gen AI (4 Desember 2026)

Dokumen ini untuk siapa pun yang melanjutkan repo ini, terutama kalau kamu memakai asisten AI (Claude Pro, Cursor, Copilot). Baca bagian **Aturan main untuk asisten AI** sebelum menyuruh AI menulis kode — ada beberapa jebakan yang sudah pernah kena di proyek ini.

---

## 1. Ringkasan satu menit

Aplikasi kasir & rekap Coffee Service sudah jalan (Full-Stack 20/22, Data Science 19/21). Yang baru dikerjakan di branch ini: **seluruh checklist Gen AI** — RAG, intent classifier terlatih, model sentimen, dan integrasi WhatsApp.

| Hal | Status |
|---|---|
| Tes backend | 31 lulus, 9 di-skip (butuh DB) |
| Tes ai-service | 44 lulus |
| Build frontend | sukses (`npm run build`) |
| Checklist Gen AI | 16 ✅ / 3 ⚠️ / 0 ❌ |
| Yang belum: deploy | ai-service di Vercel **masih kode lama**, `GEMINI_API_KEY` belum ada |

Tiga sisa ⚠️ itu **bukan kode**: kredensial Gemini, kredensial WhatsApp, dan urutan dokumen kontrak. Semua pekerjaan kode sudah selesai dan teruji.

---

## 2. Mulai dari mana (pilih sesuai tugasmu)

### Kalau tugasmu: menyambungkan Gemini / deploy
1. Baca `docs/api-contract.md` §4 (endpoint AI) — 10 menit.
2. Buka `ai-service/README.md` §7–§8 (Gemini & RAG) — 15 menit.
3. Ikuti langkah deploy di `docs/DEPLOY-AI-SERVICE.md` (kalau belum ada, lihat catatan di §8 dokumen ini).
4. Verifikasi: `curl https://coffee-service-ai.vercel.app/` harus menampilkan `"llm": "gemini-2.5-flash"`, bukan `fallback-only`.

### Kalau tugasmu: WhatsApp
1. Baca `ai-service/README.md` §8.
2. Baca `backend/src/routes/whatsapp.js` + `backend/src/services/whatsappService.js` (keduanya pendek).
3. Isi env di `backend/.env.example` bagian `WA_*`.
4. Daftarkan webhook `https://<domain-backend>/webhook/whatsapp` di Meta.
5. Uji: kirim "berapa penjualan hari ini" dari nomor pemilik → harus dibalas angka.

### Kalau tugasmu: melatih ulang model
1. Baca `ai-service/README.md` §4 (intent), §5 (sentimen), §6 (RAG).
2. Tambah contoh di `ai-service/training/data/*.jsonl` (format JSONL, satu baris satu contoh).
3. Jalankan tiga perintah di §6 dokumen ini.
4. **Jangan** mengubah `app/ml/vectorizer.py` tanpa menjalankan ulang training — kosakata dan bobot harus cocok.

### Kalau tugasmu: memperbaiki dashboard kosong (P0)
1. Lihat `backend/prisma/seedData.js` — data dummy dibangkitkan sampai 12 Nov 2026.
2. Perpanjang rentang generator, lalu `npm run db:seed`.
3. Jangan lupa: setelah data baru masuk, latih ulang model forecasting (`training/prepare_data.py` → `train_forecast.py`).

---

## 3. Peta file baru (yang ditambahkan di branch ini)

```
ai-service/
├── app/
│   ├── ml/                        # inference tanpa scikit-learn
│   │   ├── vectorizer.py          # TF-IDF portabel (dipakai training & serving)
│   │   ├── linear.py              # softmax/sigmoid + regresi logistik numpy
│   │   └── registry.py            # memuat models/*.json
│   ├── embedding.py               # embedding RAG: local (hashing) | gemini
│   ├── rag.py                     # retriever + hybrid scoring (cosine + boost tag)
│   ├── sentiment.py               # klasifikasi sentimen 2 kelas
│   └── intent.py                  # DIUBAH: keyword -> model terlatih + fallback aturan
├── data/kb/knowledge.json         # 30 chunk basis pengetahuan (sumber RAG)
├── models/                        # artifact hasil training (di-commit, ~660 KB)
│   ├── intent.json                # bobot + kosakata + metrik
│   ├── sentiment.json
│   ├── kb_vectors_local.npy       # matriks vektor 2048 dim
│   ├── kb_local.faiss             # index FAISS
│   └── kb_meta_local.json         # daftar chunk
├── training/
│   ├── train_text_models.py       # latih intent + sentimen -> JSON + laporan
│   ├── compare_text_models.py     # 5 konfigurasi x 2 task
│   ├── build_kb_index.py          # bangun index vektor + evaluasi retrieval
│   └── data/*.jsonl               # data latih/uji (intent, sentimen, eval RAG)
├── reports/                       # bukti untuk checklist (jangan dihapus)
└── tests/test_genai.py            # 16 tes baru

backend/
├── src/services/whatsappService.js  # klien Cloud API + verifikasi signature
├── src/services/chatContext.js      # konteks data untuk chat (dipakai webhook & /ai/chat)
├── src/routes/whatsapp.js           # webhook GET/POST
└── tests/whatsapp.test.js           # 10 tes

docs/api-contract.md               # kontrak API v1.1 (termasuk webhook)
frontend/src/pages/AssistantPage.jsx  # DIUBAH: badge sentimen + daftar sumber RAG
```

---

## 4. Cara menjalankan lokal

```bash
# 1. Backend
cd backend
cp .env.example .env        # isi DATABASE_URL, DIRECT_URL, JWT_SECRET
npm install
npx prisma migrate deploy
npm run db:seed             # akun demo + 18 menu + data dummy
npm run dev                 # http://localhost:4000

# 2. AI service (terminal lain)
cd ai-service
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-ml.txt    # serving + training + test
cp .env.example .env
uvicorn app.main:app --reload --port 8000    # Swagger: /docs

# 3. Frontend (terminal lain)
cd frontend
cp .env.example .env        # VITE_API_URL=http://localhost:4000
npm install
npm run dev                 # http://localhost:5173
```

Akun: tidak ada password default. Buat pemilik dengan `npm run user:create-owner -- --username=<nama> --name="<nama>"` (password dicetak sekali). Detail: `docs/ACCOUNTS.md`.

---

## 5. Verifikasi cepat (harus lulus sebelum push)

```bash
cd ai-service && pytest -q          # 44 passed
cd ../backend && npx vitest run     # 31 passed, 9 skipped
cd ../frontend && npm run build     # sukses, tanpa error

# Cek model termuat dan RAG aktif
curl -s localhost:8000/ | python3 -m json.tool
# harus: "models": {"intent": true, "sentiment": true}, "rag": {"available": true, ...}
```

Kalau `models.intent` bernilai `false`, artinya `models/intent.json` tidak ada — jalankan training dulu (§6).

---

## 6. Melatih ulang

```bash
cd ai-service
python -m training.train_text_models      # -> models/intent.json, models/sentiment.json, reports/*_report.md
python -m training.compare_text_models    # -> reports/text_model_comparison.md
python -m training.build_kb_index         # -> models/kb_* (index RAG)

# Forecasting (butuh data dari DB)
cd ../backend && npm run export:training
cd ../ai-service
python -m training.prepare_data
python -m training.train_forecast
```

**Urutan penting:** `train_text_models` dulu, baru `build_kb_index`. Kalau `knowledge.json` diubah, index **wajib** dibangun ulang — kalau tidak, RAG menjawab dengan chunk lama.

---

## 7. Aturan main untuk asisten AI (Claude Pro, Cursor, dll.)

Bagian ini penting. Beberapa hal di proyek ini sengaja dibuat begitu, dan AI yang tidak tahu konteks akan "memperbaikinya" menjadi salah.

### ❌ JANGAN tambahkan `scikit-learn` / `scipy` ke `ai-service/requirements.txt`
Bobot model sengaja diekspor ke JSON dan inference ditulis di numpy (`app/ml/linear.py`). Alasannya: fungsi Vercel dibatasi 250 MB, sedangkan scikit-learn + scipy ≈ 160 MB. Ukuran sekarang 168 MB. Kalau scikit-learn masuk `requirements.txt`, deploy akan gagal.

Kalau butuh fitur sklearn baru, taruh di `requirements-ml.txt` (khusus training), bukan `requirements.txt`.

### ❌ JANGAN ganti `app/ml/vectorizer.py` dengan `TfidfVectorizer` sklearn
Vectorizer itu dipakai **dua kali**: saat training (menghasilkan kosakata + idf) dan saat serving (menghitung vektor query). Kalau salah satu sisi diganti, hasilnya bergeser dan akurasi jatuh tanpa error. Ada tes parity di `train_text_models.py` yang membandingkan prediksi numpy vs sklearn — jalankan setiap kali mengubah vectorizer.

### ❌ JANGAN mengubah `data/kb/knowledge.json` tanpa rebuild index
Index `.npy`/`.faiss` adalah snapshot. Chunk baru tidak akan pernah ditemukan sampai `build_kb_index` dijalankan ulang.

### ❌ JANGAN commit folder `konteks/`
Isinya Project Plan, checklist, dan **Excel keuangan asli UMKM**. Repo ini publik. Folder ini sudah masuk `.gitignore`.

### ❌ JANGAN mengarang angka di laporan
Semua angka di `README.md` dan `reports/*.md` berasal dari eksekusi nyata. Kalau kamu mengubah model, jalankan training ulang dan biarkan skrip yang menulis laporannya — jangan edit manual.

### ⚠️ Hati-hati dengan `class_weight='balanced'`
Dataset intent hampir seimbang (1,26:1) dan sentimen 1,04:1. `class_weight='balanced'` tetap dipakai sebagai pengaman, bukan karena ada ketidakseimbangan besar. Kalau AI menyarankan SMOTE/oversampling, tolak — dengan 235 baris, itu akan menghancurkan hasil (augmentasi saja sudah menurunkan skor, lihat §9).

### ⚠️ Guardrail itu dua lapis, jangan dihapus salah satu
1. `OFF_TOPIC` di `app/intent.py` — filter aturan, menolak tanpa memanggil LLM (hemat kuota).
2. Model terlatih dengan ambang keyakinan 0,34.

Kalau hanya mengandalkan model, pertanyaan seperti "siapa presiden" bisa lolos saat model ragu. Kalau hanya aturan, parafrase baru akan lolos.

---

## 8. Yang belum dikerjakan (dan kenapa)

| Item | Kenapa belum | Perkiraan usaha |
|---|---|---|
| Deploy ai-service + `GEMINI_API_KEY` | butuh akses dashboard Vercel | 15 menit |
| Pindah project ke akun Vercel UMKM | butuh token dari pemilik akun lama | 30 menit — panduan: `docs/DEPLOY-MIGRATION.md` |
| Go-live data (hapus dummy, impor asli) | menunggu keputusan UMKM | 1–2 jam — panduan: `docs/GO-LIVE-DATA.md` |
| **Laporan Kemajuan (formulir individu)** | **jatuh tempo 6 Des 2026 23.59 WIB** | 30 menit per orang |
| **Mentoring Advisor via platform** | wajib 1×, batas 13 Des 2026 | booking + 1 sesi |
| **Project Brief + 4 deliverable lain** | belum ada | lihat `docs/SUBMISSION-CHECKLIST.md` |
| **Pisahkan database dev dari produksi** | sebelum UMKM mencatat data nyata | 30 menit — `docs/STAGING-SETUP.md` |
| **Cetak panduan kasir** | sebelum serah terima | `docs/Panduan Kasir - A26-CS276.pdf` |
| Nomor WhatsApp Meta | butuh akun Meta + nomor uji | 1–2 jam (kebanyakan verifikasi) |
| Data demo sampai hari ini | data dummy berhenti 12 Nov | 1 jam |
| Index embedding Gemini | butuh API key dulu | 10 menit setelah key ada |
| Tes frontend + CI | belum sempat, prioritas di bawah | 3–4 jam |
| Mockup/wireframe | tidak ada artefaknya di repo | — |

---

## 9. Keterbatasan yang harus disebut saat presentasi (jangan disembunyikan)

1. **Metrik forecasting tidak bisa diklaim.** Baseline mengalahkan Random Forest & XGBoost karena pola harian data dummy diacak. Sudah ditulis di `ai-service/README.md` §3.
2. **Metrik intent/sentimen lebih tinggi dari CV.** Holdout 0,94 vs CV 0,76. Penyebab: data uji kecil (78 & 38 kalimat) dan ditulis orang yang sama dengan data latih. Angka CV lebih jujur untuk pengguna nyata.
3. **RAG hit@1 = 1,00 tapi tidak bersih.** Baseline sebelum tag diperkaya sinonim adalah 0,833. Tag diperbaiki setelah melihat kegagalan evaluasi, jadi 1,00 optimistis. Perkiraan jujur: 0,83–1,00.
4. **Augmentasi data menurunkan skor** (0,8486 → 0,8250) sehingga tidak dipakai. Ini hasil negatif yang dilaporkan, bukan kegagalan yang disembunyikan.
5. **Embedding lokal bersifat leksikal.** Sinonim murni ("murah" vs "terjangkau") belum tentu tertangkap. Jalur Gemini (`text-embedding-004`) sudah disiapkan untuk menutupinya.
6. **WhatsApp belum diuji end-to-end** — 10 tes lulus dengan mode dry-run, tapi belum ada pesan sungguhan yang lewat Meta.

---

## 10. Struktur commit di branch ini

Branch: `feat/genai-rag-intent-whatsapp`

1. `feat(ai): model intent & sentimen terlatih + RAG` — vectorizer, linear, registry, embedding, rag, sentiment, intent, training, data, model JSON, laporan.
2. `feat(backend): webhook WhatsApp Cloud API untuk asisten` — service, route, chatContext, tes.
3. `feat(frontend): tampilkan sumber RAG dan sentimen di Asisten AI` — AssistantPage.
4. `docs: kontrak API v1.1, README, dan panduan handover` — docs, README, `.env.example`, `.gitignore`, dokumen ini.

`ai-service/app/main.py` (integrasi RAG + sentimen ke endpoint) ikut di commit 1 supaya tes `test_genai.py` lulus di commit itu juga.

---

## 11. Kontak & referensi

- Swagger live: `https://coffee-service-ai.vercel.app/docs`
- Kontrak API: `docs/api-contract.md`
- Laporan model: `ai-service/reports/intent_report.md`, `sentiment_report.md`, `rag_report.md`, `text_model_comparison.md`
- Dashboard Vercel (3 project): `coffee-service-dashboard` (FE), `coffee-service-api` (BE), `coffee-service-ai` (AI)
