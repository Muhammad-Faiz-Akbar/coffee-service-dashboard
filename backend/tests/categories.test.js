// Validasi body kategori (tanpa database).
import { describe, expect, it } from 'vitest';

process.env.DATABASE_URL ||= 'postgresql://x:y@127.0.0.1:1/none';
process.env.DIRECT_URL ||= process.env.DATABASE_URL;
const { categoryBody } = await import('../src/routes/categories.js');

const check = (body) => categoryBody.validate(body, { abortEarly: false, convert: true });

describe('validasi kategori', () => {
  it('nama + warna hex diterima, warna dijadikan huruf kecil, spasi dipangkas', () => {
    const { value, error } = check({ name: '  Musiman ', color: '#AA3377' });
    expect(error).toBeUndefined();
    expect(value).toEqual({ name: 'Musiman', color: '#aa3377' });
  });

  it('warna bukan hex 6 digit ditolak dengan pesan jelas', () => {
    for (const color of ['merah', '#fff', '#12345g', 'aa3377']) {
      const { error } = check({ name: 'Musiman', color });
      expect(error?.details[0].message).toMatch(/hex/);
    }
  });

  it('nama terlalu pendek / terlalu panjang ditolak', () => {
    expect(check({ name: 'A', color: '#000000' }).error).toBeDefined();
    expect(check({ name: 'x'.repeat(31), color: '#000000' }).error).toBeDefined();
  });
});
