import { describe, expect, it } from 'vitest';
import { RECEIPT_WIDTH, SAMPLE_TRANSACTION, buildReceipt, center, twoCols, wrap } from '../receipt';
import { receiptHtml } from '../printReceipt';

const texts = (lines) => lines.map((l) => l.text);

describe('struk 58 mm', () => {
  it('tidak ada baris yang melebihi 32 karakter', () => {
    const trx = {
      ...SAMPLE_TRANSACTION,
      note: 'Gula sedikit sekali dan es dipisah ya kak terima kasih banyak',
      items: [{ productName: 'Ice Kopi Susu Cees Spesial Dengan Nama Yang Sangat Panjang', price: 1250000, qty: 120, subtotal: 150000000 }],
      total: 150000000,
      paidAmount: 200000000,
    };
    const lines = buildReceipt(trx, { storeName: 'Coffee Service Cabang Banda Aceh Kota', address: 'Jl. Teuku Nyak Arief No. 123, Darussalam, Banda Aceh', footer: 'Terima kasih! Follow IG @coffeeservice untuk promo mingguan' }, { customer: 'Andi Saputra Wijaya Kusuma', table: '12' });
    for (const t of texts(lines)) expect(t.length).toBeLessThanOrEqual(RECEIPT_WIDTH);
  });

  it('memuat item, total, bayar & kembalian tunai', () => {
    const t = texts(buildReceipt(SAMPLE_TRANSACTION)).join('\n');
    expect(t).toContain('Ice Sanger Cees');
    expect(t).toMatch(/\n  2 x 18\.000\s+36\.000/); // menjorok di bawah nama menu
    expect(t).toMatch(/TOTAL \(3 item\)\s+Rp51\.000/);
    expect(t).toMatch(/Bayar \(Tunai\)\s+Rp100\.000/);
    expect(t).toMatch(/Kembali\s+Rp49\.000/);
  });

  it('non-tunai atau tanpa uang diterima: hanya metode bayar, tanpa kembalian', () => {
    const qris = texts(buildReceipt({ ...SAMPLE_TRANSACTION, paymentMethod: 'QRIS', paidAmount: null })).join('\n');
    expect(qris).toMatch(/Bayar\s+QRIS/);
    expect(qris).not.toContain('Kembali');
  });

  it('isian kasir, status void, dan transaksi yang masih di antrean', () => {
    const t = texts(buildReceipt({ ...SAMPLE_TRANSACTION, code: null, status: 'VOID' }, undefined, { customer: 'Andi', table: '5', note: 'Dibungkus' })).join('\n');
    expect(t).toContain('*** DIBATALKAN ***');
    expect(t).toMatch(/No\s+MENUNGGU SINKRON/);
    expect(t).toMatch(/Pelanggan\s+Andi/);
    expect(t).toMatch(/Meja\s+5/);
    expect(t).toContain('Catatan: Dibungkus');
  });

  it('nama kasir bisa disembunyikan lewat pengaturan', () => {
    expect(texts(buildReceipt(SAMPLE_TRANSACTION, { showCashier: false })).join('\n')).not.toContain('Kasir');
  });

  it('helper tata letak', () => {
    expect(twoCols('Total', 'Rp5.000')).toHaveLength(32);
    expect(center('ABC')).toBe(`${' '.repeat(14)}ABC`);
    expect(wrap('a'.repeat(40))).toEqual(['a'.repeat(32), 'a'.repeat(8)]);
  });

  it('teks di-escape sebelum dijadikan HTML', () => {
    const html = receiptHtml([{ text: '<img src=x onerror=alert(1)>' }]);
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;img');
  });
});
