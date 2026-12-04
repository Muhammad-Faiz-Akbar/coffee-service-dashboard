-- Cetak struk: uang diterima disimpan agar kembalian tampil saat struk dicetak ulang,
-- dan tabel pengaturan untuk kepala/kaki struk. Keduanya aditif, aman untuk data lama
-- dan untuk backend versi lama (kolom baru boleh kosong).

ALTER TABLE "Transaction" ADD COLUMN "paidAmount" INTEGER;

CREATE TABLE "Setting" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("key")
);

-- Hanya diakses lewat backend (Prisma, pemilik tabel). Tutup akses Data API Supabase.
ALTER TABLE "Setting" ENABLE ROW LEVEL SECURITY;
