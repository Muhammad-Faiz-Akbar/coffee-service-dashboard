// Kategori menu: warna tag dan daftar kategori untuk filter kasir.

/** Pilihan warna cepat di pop-up kategori. Semua cukup gelap untuk teks putih. */
export const PRESET_COLORS = [
  { hex: '#0c2957', name: 'Biru dongker' },
  { hex: '#0369a1', name: 'Biru langit' },
  { hex: '#0f766e', name: 'Hijau toska' },
  { hex: '#15803d', name: 'Hijau' },
  { hex: '#4d7c0f', name: 'Hijau zaitun' },
  { hex: '#b45309', name: 'Oranye' },
  { hex: '#b91c1c', name: 'Merah' },
  { hex: '#be185d', name: 'Merah muda' },
  { hex: '#7e22ce', name: 'Ungu' },
  { hex: '#4338ca', name: 'Nila' },
  { hex: '#6f4e37', name: 'Cokelat' },
  { hex: '#475569', name: 'Abu-abu' },
];

export const DEFAULT_COLOR = PRESET_COLORS[0].hex;
export const HEX_COLOR = /^#[0-9a-f]{6}$/i;

const DARK_TEXT = '#1c1917';

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Warna teks (putih/gelap) yang paling terbaca di atas warna tag. */
export function tagTextColor(bg) {
  if (!HEX_COLOR.test(bg || '')) return DARK_TEXT;
  return contrast('#ffffff', bg) >= contrast(DARK_TEXT, bg) ? '#ffffff' : DARK_TEXT;
}

/** Kategori unik dari daftar menu, urut seperti pengaturan pemilik. Dipakai filter kasir. */
export function categoriesFromProducts(products = []) {
  const map = new Map();
  for (const p of products) {
    const c = p?.category;
    if (c && typeof c === 'object' && c.id != null) map.set(c.id, c);
  }
  return [...map.values()].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name, 'id'));
}
