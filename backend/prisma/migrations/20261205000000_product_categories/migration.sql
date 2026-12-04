-- Kategori menu yang bisa diatur pemilik (nama + warna), menggantikan enum tetap.
-- Aman untuk data yang sudah ada: tiga kategori lama dibuat ulang sebagai baris,
-- lalu setiap menu dihubungkan ke kategori yang sesuai.
-- Kolom lama "category" (enum) SENGAJA belum dihapus supaya backend versi lama
-- tetap jalan bila migrasi dijalankan sebelum deploy kode baru.

CREATE TABLE "Category" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- Hanya diakses lewat backend (Prisma, pemilik tabel). Tutup akses Data API Supabase.
ALTER TABLE "Category" ENABLE ROW LEVEL SECURITY;

INSERT INTO "Category" ("name", "color", "sortOrder", "updatedAt") VALUES
    ('Kopi', '#6f4e37', 1, CURRENT_TIMESTAMP),
    ('Non-Kopi', '#0f766e', 2, CURRENT_TIMESTAMP),
    ('Tambahan', '#b45309', 3, CURRENT_TIMESTAMP);

ALTER TABLE "Product" ADD COLUMN "categoryId" INTEGER;

UPDATE "Product" AS p
SET "categoryId" = c."id"
FROM "Category" AS c
WHERE c."name" = CASE p."category"
    WHEN 'KOPI' THEN 'Kopi'
    WHEN 'NON_KOPI' THEN 'Non-Kopi'
    ELSE 'Tambahan'
END;

ALTER TABLE "Product" ALTER COLUMN "categoryId" SET NOT NULL;

CREATE INDEX "Product_categoryId_idx" ON "Product"("categoryId");

ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey"
    FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
