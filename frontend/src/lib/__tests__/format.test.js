import { describe, expect, it } from 'vitest';
import { num, parseNumber, pct, rupiah, rupiahShort } from '../format';

// Intl memakai spasi tak-putus (U+00A0) di antara "Rp" dan angka
const rp = (s) => s.replace(/ /g, ' ');

describe('rupiah', () => {
  it('memformat angka bulat dengan titik ribuan', () => {
    expect(rp(rupiah(18000))).toBe('Rp 18.000');
    expect(rp(rupiah(1250000))).toBe('Rp 1.250.000');
  });

  it('menganggap nilai kosong atau bukan angka sebagai 0, bukan "Rp NaN"', () => {
    expect(rp(rupiah(0))).toBe('Rp 0');
    expect(rp(rupiah(null))).toBe('Rp 0');
    expect(rp(rupiah(undefined))).toBe('Rp 0');
    expect(rp(rupiah('abc'))).toBe('Rp 0');
  });

  it('membulatkan pecahan ke rupiah terdekat', () => {
    expect(rp(rupiah(18000.6))).toBe('Rp 18.001');
  });
});

describe('parseNumber (input nominal)', () => {
  it('membuang pemisah ribuan dan simbol', () => {
    expect(parseNumber('18.000')).toBe(18000);
    expect(parseNumber('Rp 1.250.000')).toBe(1250000);
  });

  it('mengembalikan 0 untuk input kosong', () => {
    expect(parseNumber('')).toBe(0);
    expect(parseNumber('   ')).toBe(0);
  });
});

describe('num, rupiahShort, pct', () => {
  it('num memakai titik ribuan dan aman untuk nilai kosong', () => {
    expect(num(1234)).toBe('1.234');
    expect(num(undefined)).toBe('0');
  });

  it('rupiahShort meringkas untuk sumbu grafik', () => {
    expect(rupiahShort(1_200_000)).toBe('1,2 jt');
    expect(rupiahShort(850_000)).toBe('850 rb');
    expect(rupiahShort(500)).toBe('500');
  });

  it('pct memberi tanda + untuk kenaikan dan null untuk data kosong', () => {
    expect(pct(12.5)).toBe('+12,5%');
    expect(pct(-3)).toBe('-3%');
    expect(pct(null)).toBeNull();
  });
});
