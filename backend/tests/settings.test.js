// Validasi pengaturan struk (tanpa database).
import { describe, expect, it } from 'vitest';

process.env.DATABASE_URL ||= 'postgresql://x:y@127.0.0.1:1/none';
process.env.DIRECT_URL ||= process.env.DATABASE_URL;
const { receiptBody, RECEIPT_DEFAULTS } = await import('../src/routes/settings.js');

const check = (body) => receiptBody.validate(body, { abortEarly: false, convert: true });

describe('pengaturan struk', () => {
  it('nilai bawaan sendiri lolos validasi', () => {
    expect(check(RECEIPT_DEFAULTS).error).toBeUndefined();
  });

  it('kolom opsional boleh kosong dan diisi bawaan', () => {
    const { value, error } = check({ storeName: '  Kopi Kita ' });
    expect(error).toBeUndefined();
    expect(value).toEqual({ storeName: 'Kopi Kita', address: '', phone: '', footer: '', showLogo: true, logo: null });
  });

  it('logo hanya menerima PNG data URL yang wajar', () => {
    expect(check({ storeName: 'Kopi', logo: 'data:image/png;base64,iVBORw0KGgo=' }).error).toBeUndefined();
    expect(check({ storeName: 'Kopi', logo: null }).error).toBeUndefined();
    expect(check({ storeName: 'Kopi', logo: 'https://contoh.com/logo.png' }).error).toBeDefined();
    expect(check({ storeName: 'Kopi', logo: 'data:image/svg+xml;base64,PHN2Zz4=' }).error).toBeDefined();
    expect(check({ storeName: 'Kopi', logo: `data:image/png;base64,${'A'.repeat(150_000)}` }).error).toBeDefined();
  });

  it('nama toko wajib & dibatasi agar muat di kertas 58 mm', () => {
    expect(check({ storeName: '' }).error).toBeDefined();
    expect(check({ storeName: 'x'.repeat(33) }).error).toBeDefined();
  });
});
