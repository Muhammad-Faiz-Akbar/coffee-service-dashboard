-- Foto menu: disimpan sebagai data URL base64 di database agar tidak butuh
-- layanan penyimpanan tambahan. Dikirim lewat endpoint terpisah, tidak ikut
-- di daftar produk.
ALTER TABLE "Product" ADD COLUMN "imageData" TEXT;
ALTER TABLE "Product" ADD COLUMN "imageVersion" TIMESTAMP(3);
