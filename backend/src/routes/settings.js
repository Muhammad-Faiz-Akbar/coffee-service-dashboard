import { Router } from 'express';
import { prisma } from '../db.js';
import { ownerOnly } from '../middleware/auth.js';
import { J, validate } from '../middleware/validate.js';
import { asyncHandler } from '../utils/errors.js';
import { emitChange } from '../realtime.js';

// Pengaturan struk: kepala & kaki struk yang dicetak kasir.
// Semua akun boleh membaca (kasir butuh untuk mencetak); hanya pemilik yang mengubah.
const router = Router();

export const RECEIPT_DEFAULTS = Object.freeze({
  storeName: 'Coffee Service',
  address: 'Banda Aceh',
  phone: '',
  footer: 'Terima kasih sudah mampir!',
  showCashier: true,
});

export const receiptBody = J.object({
  storeName: J.string().trim().min(2).max(32).required().label('Nama toko'),
  address: J.string().trim().max(120).allow('').default('').label('Alamat'),
  phone: J.string().trim().max(32).allow('').default('').label('Kontak'),
  footer: J.string().trim().max(160).allow('').default('').label('Teks bawah'),
  showCashier: J.boolean().default(true).label('Tampilkan nama kasir'),
});

const KEY = 'receipt';

export async function readReceiptSettings() {
  const row = await prisma.setting.findUnique({ where: { key: KEY } });
  return { ...RECEIPT_DEFAULTS, ...(row?.value || {}) };
}

router.get(
  '/receipt',
  asyncHandler(async (_req, res) => {
    res.json({ status: 'success', data: { receipt: await readReceiptSettings() } });
  }),
);

router.put(
  '/receipt',
  ownerOnly,
  validate({ body: receiptBody }),
  asyncHandler(async (req, res) => {
    const value = req.valid.body;
    await prisma.setting.upsert({ where: { key: KEY }, update: { value }, create: { key: KEY, value } });
    emitChange('settings');
    res.json({ status: 'success', message: 'Pengaturan struk disimpan.', data: { receipt: { ...RECEIPT_DEFAULTS, ...value } } });
  }),
);

export default router;
