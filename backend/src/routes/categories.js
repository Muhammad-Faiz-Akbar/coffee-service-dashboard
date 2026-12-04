import { Router } from 'express';
import { prisma } from '../db.js';
import { ownerOnly } from '../middleware/auth.js';
import { J, validate } from '../middleware/validate.js';
import { asyncHandler, conflict, notFound } from '../utils/errors.js';
import { emitChange } from '../realtime.js';

// Kategori menu: diatur pemilik, dipakai sebagai tag berwarna di menu dan filter kasir.
const router = Router();

export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export const categoryBody = J.object({
  name: J.string().trim().min(2).max(30).required().label('Nama kategori'),
  color: J.string().trim().pattern(HEX_COLOR).lowercase().required().label('Warna')
    .messages({ 'string.pattern.base': 'Warna harus kode hex, mis. #0c2957' }),
  sortOrder: J.number().integer().min(0).max(1000).label('Urutan'),
});

const idParam = J.object({ id: J.number().integer().positive().required().label('ID') });

const ORDER = [{ sortOrder: 'asc' }, { name: 'asc' }];
const withCount = ({ _count, ...c }) => ({ ...c, productCount: _count.products });

// Nama kategori unik tanpa membedakan huruf besar/kecil ("Kopi" = "kopi").
async function assertNameFree(name, exceptId) {
  const same = await prisma.category.findFirst({
    where: { name: { equals: name, mode: 'insensitive' }, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
    select: { id: true },
  });
  if (same) throw conflict(`Kategori "${name}" sudah ada.`, { name: 'Nama kategori sudah dipakai' });
}

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const rows = await prisma.category.findMany({ orderBy: ORDER, include: { _count: { select: { products: true } } } });
    res.json({ status: 'success', data: { categories: rows.map(withCount) } });
  }),
);

router.post(
  '/',
  ownerOnly,
  validate({ body: categoryBody }),
  asyncHandler(async (req, res) => {
    const { name, color, sortOrder } = req.valid.body;
    await assertNameFree(name);
    // Kategori baru ditaruh paling akhir bila urutan tidak diisi.
    const last = sortOrder ?? ((await prisma.category.aggregate({ _max: { sortOrder: true } }))._max.sortOrder ?? 0) + 1;
    const category = await prisma.category.create({ data: { name, color, sortOrder: last } });
    emitChange('product');
    res.status(201).json({ status: 'success', message: 'Kategori ditambahkan.', data: { category: { ...category, productCount: 0 } } });
  }),
);

router.put(
  '/:id',
  ownerOnly,
  validate({ params: idParam, body: categoryBody }),
  asyncHandler(async (req, res) => {
    const { id } = req.valid.params;
    const exists = await prisma.category.findUnique({ where: { id }, select: { id: true } });
    if (!exists) throw notFound('Kategori tidak ditemukan.');
    const { name, color, sortOrder } = req.valid.body;
    await assertNameFree(name, id);
    const category = await prisma.category.update({
      where: { id },
      data: { name, color, ...(sortOrder === undefined ? {} : { sortOrder }) },
      include: { _count: { select: { products: true } } },
    });
    emitChange('product');
    res.json({ status: 'success', message: 'Kategori diperbarui.', data: { category: withCount(category) } });
  }),
);

// Hanya kategori kosong yang boleh dihapus, supaya tidak ada menu tanpa kategori.
router.delete(
  '/:id',
  ownerOnly,
  validate({ params: idParam }),
  asyncHandler(async (req, res) => {
    const { id } = req.valid.params;
    const cat = await prisma.category.findUnique({ where: { id }, include: { _count: { select: { products: true } } } });
    if (!cat) throw notFound('Kategori tidak ditemukan.');
    if (cat._count.products > 0) {
      throw conflict(`Kategori "${cat.name}" masih dipakai ${cat._count.products} menu. Pindahkan menunya dulu.`);
    }
    await prisma.category.delete({ where: { id } });
    emitChange('product');
    res.json({ status: 'success', message: 'Kategori dihapus.' });
  }),
);

export default router;
