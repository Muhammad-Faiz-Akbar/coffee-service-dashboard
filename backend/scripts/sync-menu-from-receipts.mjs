// Sinkronisasi menu dengan struk POS asli (1–4 Des 2026).
//
// Sumber kebenaran: konteks/data asli.xlsx — 36 struk yang benar-benar terjadi.
// Harga di menu lama berasal dari rekap bulanan; beberapa sudah tidak sesuai.
//
// Menjalankan skrip ini aman diulang: hanya mengubah yang perlu.
//
//   npm run menu:sync-receipts            # lihat rencana
//   npm run menu:sync-receipts -- --yes   # terapkan
//
// Yang dilakukan:
//   1. Menyesuaikan 2 harga yang berbeda dari struk
//   2. Menambah 2 menu yang ada di struk tetapi belum ada di aplikasi
//
// CATATAN HPP: kedua menu baru tidak punya HPP di sumber mana pun (Excel lama
// maupun struk). Nilainya diestimasi dari menu terdekat dan DITANDAI di output.
// Pemilik perlu mengonfirmasi; HPP hanya memengaruhi tampilan laba, bukan omzet.

import { PrismaClient } from '@prisma/client';
import { guardDb } from './lib/db-guard.mjs';

const prisma = new PrismaClient();
const APPLY = process.argv.includes('--yes');

const PRICE_FIX = [
  { name: 'Ice Kopi Susu Cees', from: 21000, to: 19000 },
  { name: 'Hot Kopi Susu Cees', from: 19000, to: 18000 },
];

const NEW_MENU = [
  {
    name: 'Kopi Coklat',
    categoryName: 'Kopi',
    price: 23000,
    hpp: 9093, // estimasi: setara Hot Kopi Susu Cees
    hppBasis: 'estimasi dari Hot Kopi Susu Cees (Rp 9.093)',
    sortOrder: 20,
  },
  {
    name: 'Ice Coklat Cees',
    categoryName: 'Non-Kopi',
    price: 21000,
    hpp: 6662, // estimasi: setara Ice Kopi Susu Cees
    hppBasis: 'estimasi dari Ice Kopi Susu Cees (Rp 6.662)',
    sortOrder: 21,
  },
];

const rp = (n) => 'Rp' + Number(n).toLocaleString('id-ID');

async function main() {
  await guardDb({ action: 'menyesuaikan menu & harga', destructive: APPLY });

  console.log('RENCANA PERUBAHAN MENU\n');

  // Harga
  for (const fix of PRICE_FIX) {
    const p = await prisma.product.findUnique({ where: { name: fix.name }, select: { price: true } });
    if (!p) { console.log(`  ! ${fix.name} — tidak ditemukan, dilewati`); continue; }
    const beda = p.price !== fix.to;
    console.log(`  ${beda ? '~' : '='} ${fix.name.padEnd(22)} ${rp(p.price)} -> ${rp(fix.to)}${beda ? '' : '  (sudah sama)'}`);
  }

  // Menu baru
  for (const m of NEW_MENU) {
    const ada = await prisma.product.findUnique({ where: { name: m.name }, select: { price: true } });
    console.log(`  ${ada ? '=' : '+'} ${m.name.padEnd(22)} ${ada ? `sudah ada (${rp(ada.price)})` : `${rp(m.price)} · HPP ${m.hppBasis}`}`);
  }

  if (!APPLY) {
    console.log('\n--- DRY RUN: belum ada yang diubah ---');
    console.log('Terapkan dengan:  npm run menu:sync-receipts -- --yes\n');
    return;
  }

  console.log('\nMenerapkan…');
  for (const fix of PRICE_FIX) {
    const p = await prisma.product.findUnique({ where: { name: fix.name }, select: { id: true, price: true } });
    if (!p || p.price === fix.to) continue;
    await prisma.product.update({ where: { id: p.id }, data: { price: fix.to } });
    console.log(`  ✓ ${fix.name}: ${rp(p.price)} -> ${rp(fix.to)}`);
  }
  for (const m of NEW_MENU) {
    const ada = await prisma.product.findUnique({ where: { name: m.name }, select: { id: true } });
    if (ada) continue;
    const { hppBasis, categoryName, ...data } = m;
    const category = await prisma.category.findUnique({ where: { name: categoryName }, select: { id: true } });
    if (!category) { console.log(`  ! ${m.name} — kategori "${categoryName}" tidak ada, dilewati`); continue; }
    await prisma.product.create({ data: { ...data, categoryId: category.id } });
    console.log(`  ✓ ${m.name} ditambahkan (${rp(m.price)}) — HPP ${hppBasis}`);
  }

  const total = await prisma.product.count();
  console.log(`\nMenu sekarang: ${total} item`);
  console.log('\n⚠ HPP dua menu baru masih ESTIMASI. Minta pemilik mengonfirmasi lewat');
  console.log('  Menu & Harga. HPP hanya memengaruhi laba kotor, bukan omzet.\n');
}

main()
  .catch((e) => { console.error('\n✗ Gagal:', e.message, '\n'); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
