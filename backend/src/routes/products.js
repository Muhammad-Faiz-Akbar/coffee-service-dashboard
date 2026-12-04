import { Router } from 'express';
import { prisma } from '../db.js';
import { ownerOnly } from '../middleware/auth.js';
import { J, validate } from '../middleware/validate.js';
import { asyncHandler, notFound, unprocessable } from '../utils/errors.js';
import { emitChange } from '../realtime.js';

const router = Router();

const productBody = J.object({
  name: J.string().trim().min(2).max(60).required().label('Nama menu'),
  categoryId: J.number().integer().positive().required().label('Kategori')
    .messages({ 'any.required': 'Pilih kategori' }),
  price: J.number().integer().min(0).max(10_000_000).required().label('Harga jual'),
  hpp: J.number().integer().min(0).max(10_000_000).required().label('HPP'),
  isActive: J.boolean().default(true).label('Status aktif'),
  sortOrder: J.number().integer().min(0).default(0).label('Urutan'),
});

const idParam = J.object({ id: J.number().integer().positive().required().label('ID') });

const CATEGORY_SELECT = { select: { id: true, name: true, color: true, sortOrder: true } };

async function assertCategory(categoryId) {
  const found = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
  if (!found) throw unprocessable('Kategori tidak ditemukan. Muat ulang halaman.', { categoryId: 'Kategori tidak ditemukan' });
}

// Kolom gambar dan kolom kategori lama tidak pernah dikirim ke klien.
const publicProduct = ({ imageData, legacyCategory, ...p }) => p;

router.get(
  '/',
  validate({ query: J.object({ includeInactive: J.boolean().default(false) }) }),
  asyncHandler(async (req, res) => {
    const rows = await prisma.product.findMany({
      where: req.valid.query.includeInactive ? {} : { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
      include: { category: CATEGORY_SELECT },
    });
    // imageData tidak ikut daftar (bisa ratusan KB per menu). Klien hanya perlu
    // tahu apakah fotonya ada, lalu mengambil lewat /products/:id/image.
    // hpp hanya untuk OWNER: kasir tidak perlu margin untuk mencatat penjualan,
    // dan sebelumnya nilai ini bisa dibaca lewat DevTools.
    const isOwner = req.user?.role === 'OWNER';
    const products = rows.map(({ imageData, legacyCategory, hpp, ...p }) => ({
      ...p,
      ...(isOwner ? { hpp } : {}),
      hasImage: Boolean(imageData),
    }));
    res.json({ status: 'success', data: { products } });
  }),
);

router.post(
  '/',
  ownerOnly,
  validate({ body: productBody }),
  asyncHandler(async (req, res) => {
    await assertCategory(req.valid.body.categoryId);
    const product = publicProduct(await prisma.product.create({ data: req.valid.body, include: { category: CATEGORY_SELECT } }));
    emitChange('product');
    res.status(201).json({ status: 'success', message: 'Menu berhasil ditambahkan.', data: { product } });
  }),
);

router.put(
  '/:id',
  ownerOnly,
  validate({ params: idParam, body: productBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.valid.params;
    const exists = await prisma.product.findUnique({ where: { id } });
    if (!exists) throw notFound('Menu tidak ditemukan.');
    await assertCategory(req.valid.body.categoryId);
    const product = publicProduct(await prisma.product.update({ where: { id }, data: req.valid.body, include: { category: CATEGORY_SELECT } }));
    emitChange('product');
    res.json({ status: 'success', message: 'Menu berhasil diperbarui.', data: { product } });
  }),
);

// ---------- Foto menu ----------
const MAX_IMAGE_BYTES = 500 * 1024;
const DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/;

const imageBody = J.object({
  dataUrl: J.string().required().label('Foto'),
});

// Gambar publik: <img src> tidak bisa mengirim header Authorization, jadi endpoint
// ini tanpa token. Isinya hanya foto menu, bukan data penjualan. Nama file diberi
// versi (?v=) oleh klien agar cache browser ter-refresh setelah foto diganti.
export const getProductImage = [
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const { id } = req.valid.params;
    const product = await prisma.product.findUnique({
      where: { id },
      select: { imageData: true, isActive: true },
    });
    if (!product?.imageData) throw notFound('Menu ini belum punya foto.');

    const match = DATA_URL_RE.exec(product.imageData);
    if (!match) throw notFound('Foto menu tidak dapat dibaca.');

    const buffer = Buffer.from(match[2], 'base64');
    const mime = `image/${match[1] === 'jpg' ? 'jpeg' : match[1]}`;
    // Hanya versi bertanda `?v=` yang boleh di-cache lama. Tanpa itu, foto yang
    // sudah dihapus akan tetap tersaji dari cache CDN selama seminggu.
    const versioned = typeof req.query.v === 'string' && req.query.v.length > 0;
    res.set({
      'Content-Type': mime,
      'Content-Length': String(buffer.length),
      'Cache-Control': versioned ? 'public, max-age=604800, immutable' : 'no-store',
      // Frontend dan API beda domain. Helmet default memasang
      // Cross-Origin-Resource-Policy: same-origin, yang membuat browser
      // menolak menampilkan gambar ini (<img> jadi ikon rusak).
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    res.send(buffer);
  }),
];

router.post(
  '/:id/image',
  ownerOnly,
  validate({ params: idParam, body: imageBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.valid.params;
    const exists = await prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw notFound('Menu tidak ditemukan.');

    const match = DATA_URL_RE.exec(req.valid.body.dataUrl.trim());
    if (!match) {
      throw unprocessable('Format foto harus JPEG, PNG, atau WebP.', {
        dataUrl: 'Format foto tidak didukung',
      });
    }
    const bytes = Math.floor((match[2].length * 3) / 4);
    if (bytes > MAX_IMAGE_BYTES) {
      throw unprocessable(
        `Foto terlalu besar (${Math.round(bytes / 1024)} KB). Maksimal 500 KB.`,
        { dataUrl: 'Foto terlalu besar' },
      );
    }

    const product = await prisma.product.update({
      where: { id },
      data: { imageData: req.valid.body.dataUrl.trim(), imageVersion: new Date() },
      select: { id: true, imageVersion: true },
    });
    emitChange('product');
    res.json({ status: 'success', message: 'Foto menu disimpan.', data: { product } });
  }),
);

router.delete(
  '/:id/image',
  ownerOnly,
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const { id } = req.valid.params;
    const exists = await prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw notFound('Menu tidak ditemukan.');
    await prisma.product.update({ where: { id }, data: { imageData: null, imageVersion: null } });
    emitChange('product');
    res.json({ status: 'success', message: 'Foto menu dihapus.' });
  }),
);

// Menu tidak dihapus permanen agar riwayat transaksi tetap utuh -> dinonaktifkan.
router.delete(
  '/:id',
  ownerOnly,
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const { id } = req.valid.params;
    const exists = await prisma.product.findUnique({ where: { id } });
    if (!exists) throw notFound('Menu tidak ditemukan.');
    await prisma.product.update({ where: { id }, data: { isActive: false } });
    emitChange('product');
    res.json({ status: 'success', message: 'Menu dinonaktifkan dan tidak tampil lagi di kasir.' });
  }),
);

export default router;
