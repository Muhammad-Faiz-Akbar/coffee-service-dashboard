// Penyusun struk kasir untuk printer thermal 58 mm (RPP02N dan sejenisnya).
// Kertas 58 mm punya area cetak ±48 mm = 32 karakter huruf monospace per baris.
// Hasilnya berupa daftar baris teks, dipakai untuk pratinjau di layar dan untuk dicetak.
import { PAYMENT_LABEL, num } from './format';
import { fmtTime, toKey } from './dates';

export const RECEIPT_WIDTH = 32;

/** Logo bawaan: hitam-putih untuk printer thermal (dari logo asli Coffee Service). */
export const RECEIPT_LOGO_URL = '/receipt-logo.png';

/** Hanya logo bawaan atau PNG unggahan pemilik yang boleh dipakai sebagai sumber gambar. */
const SAFE_LOGO = /^(\/receipt-logo\.png|data:image\/png;base64,[A-Za-z0-9+/]+={0,2})$/;
export const logoSrc = (logo) => (logo && SAFE_LOGO.test(logo) ? logo : RECEIPT_LOGO_URL);

export const RECEIPT_DEFAULTS = Object.freeze({
  storeName: 'Coffee Service',
  address: 'Banda Aceh',
  phone: '',
  footer: 'Terima kasih sudah mampir!',
  showLogo: true,
  logo: null, // data URL PNG unggahan pemilik; null = logo bawaan
});

const rp = (n) => `Rp${num(n)}`;
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

/** Pecah teks menjadi baris selebar `width`; kata yang terlalu panjang dipotong paksa. */
export function wrap(text, width = RECEIPT_WIDTH) {
  const words = clean(text).split(' ').filter(Boolean);
  const lines = [];
  let line = '';
  for (let word of words) {
    while (word.length > width) {
      if (line) { lines.push(line); line = ''; }
      lines.push(word.slice(0, width));
      word = word.slice(width);
    }
    if (!word) continue;
    if (!line) line = word;
    else if (line.length + 1 + word.length <= width) line += ` ${word}`;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  return lines;
}

/** Teks kiri dan kanan dalam satu baris; kiri dipotong bila bertabrakan. */
export function twoCols(left, right, width = RECEIPT_WIDTH) {
  const r = String(right);
  const room = Math.max(0, width - r.length - 1);
  const indent = String(left).match(/^ */)[0]; // jorok di awal dipertahankan
  const l = (indent + clean(left)).slice(0, room);
  return l + ' '.repeat(width - l.length - r.length) + r;
}

export function center(text, width = RECEIPT_WIDTH) {
  const t = clean(text).slice(0, width);
  const pad = Math.floor((width - t.length) / 2);
  return ' '.repeat(pad) + t;
}

const DIVIDER = '-'.repeat(RECEIPT_WIDTH);

function fmtDateTime(date) {
  const [y, m, d] = toKey(date).split('-');
  return `${d}/${m}/${y} ${fmtTime(date)}`;
}

/** Contoh transaksi untuk pratinjau & cetak uji di pengaturan struk. */
export const SAMPLE_TRANSACTION = Object.freeze({
  code: 'TRX-CONTOH-000000',
  occurredAt: '2026-12-04T03:30:00.000Z',
  paymentMethod: 'TUNAI',
  status: 'ACTIVE',
  total: 51000,
  paidAmount: 100000,
  note: '',
  cashier: { name: 'Kasir 1' },
  items: [
    { productName: 'Ice Sanger Cees', price: 18000, qty: 2, subtotal: 36000 },
    { productName: 'Hot Long Black', price: 15000, qty: 1, subtotal: 15000 },
  ],
});

/**
 * Susun struk.
 * @param {object} trx      transaksi (bentuk sama dengan respons API /transactions)
 * @param {object} store    pengaturan struk (nama toko, alamat, kontak, teks bawah)
 * @param {object} extra    isian kasir di pratinjau: customer, note
 * @returns {{text?: string, bold?: boolean, logo?: string}[]}
 */
export function buildReceipt(trx, store = RECEIPT_DEFAULTS, extra = {}) {
  const s = { ...RECEIPT_DEFAULTS, ...store };
  const out = [];
  const push = (text, opts = {}) => out.push({ text, ...opts });

  if (trx.status === 'VOID') push(center('*** DIBATALKAN ***'), { bold: true });
  // Logo sudah memuat nama toko; tanpa logo, nama toko dicetak sebagai teks.
  if (s.showLogo) out.push({ logo: logoSrc(s.logo) });
  else wrap(s.storeName.toUpperCase()).forEach((l) => push(center(l), { bold: true }));
  wrap(s.address).forEach((l) => push(center(l)));
  if (clean(s.phone)) wrap(s.phone).forEach((l) => push(center(l)));
  push(DIVIDER);

  push(twoCols('No', trx.code || 'MENUNGGU SINKRON'));
  push(twoCols('Waktu', fmtDateTime(trx.occurredAt || new Date())));
  if (clean(extra.customer)) push(twoCols('Pelanggan', clean(extra.customer)));
  push(DIVIDER);

  for (const it of trx.items || []) {
    wrap(it.productName).forEach((l) => push(l));
    push(twoCols(`  ${it.qty} x ${num(it.price)}`, num(it.subtotal ?? it.price * it.qty)));
  }
  push(DIVIDER);

  const cups = (trx.items || []).reduce((n, it) => n + it.qty, 0);
  push(twoCols(`TOTAL (${cups} item)`, rp(trx.total)), { bold: true });
  const method = PAYMENT_LABEL[trx.paymentMethod] || trx.paymentMethod || '';
  if (trx.paymentMethod === 'TUNAI' && trx.paidAmount != null && trx.paidAmount >= trx.total) {
    push(twoCols(`Bayar (${method})`, rp(trx.paidAmount)));
    push(twoCols('Kembali', rp(trx.paidAmount - trx.total)));
  } else {
    push(twoCols('Bayar', method));
  }

  const notes = [clean(trx.note), clean(extra.note)].filter(Boolean);
  if (notes.length) {
    push(DIVIDER);
    notes.forEach((n) => wrap(`Catatan: ${n}`).forEach((l) => push(l)));
  }

  if (clean(s.footer)) {
    push('');
    wrap(s.footer).forEach((l) => push(center(l)));
  }
  return out;
}
