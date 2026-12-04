import { describe, expect, it } from 'vitest';
import { PRESET_COLORS, categoriesFromProducts, tagTextColor } from '../categories';

describe('warna tag kategori', () => {
  it('teks putih di warna gelap, teks gelap di warna terang', () => {
    expect(tagTextColor('#0c2957')).toBe('#ffffff');
    expect(tagTextColor('#fde68a')).toBe('#1c1917');
    expect(tagTextColor('bukan-warna')).toBe('#1c1917');
  });

  it('semua warna cepat memakai teks putih (cukup kontras)', () => {
    for (const p of PRESET_COLORS) expect(tagTextColor(p.hex)).toBe('#ffffff');
  });
});

describe('kategori untuk filter kasir', () => {
  const kopi = { id: 1, name: 'Kopi', color: '#6f4e37', sortOrder: 1 };
  const teh = { id: 2, name: 'Teh', color: '#0f766e', sortOrder: 2 };

  it('unik, urut sesuai pengaturan pemilik', () => {
    const products = [{ category: teh }, { category: kopi }, { category: kopi }];
    expect(categoriesFromProducts(products)).toEqual([kopi, teh]);
  });

  it('data lama dari cache offline (kategori berupa teks) diabaikan, tidak error', () => {
    expect(categoriesFromProducts([{ category: 'KOPI' }, { category: null }, null])).toEqual([]);
  });
});
