// Hapus data DUMMY hasil seed, tanpa menyentuh data asli.
//
// Data dummy dikenali dari `clientId` yang diawali "seed-" — hanya itu yang
// dibuat oleh prisma/seed.js. Transaksi yang dicatat lewat aplikasi selalu
// memakai UUID, jadi tidak akan ikut terhapus.
//
// Jalankan dari folder backend:
//   node --env-file=.env scripts/purge-demo-data.mjs              # hanya lihat (dry-run)
//   node --env-file=.env scripts/purge-demo-data.mjs --yes        # hapus transaksi dummy
//   node --env-file=.env scripts/purge-demo-data.mjs --yes --include-cash
//
// Opsi:
//   --yes           benar-benar menghapus (tanpa ini hanya melaporkan)
//   --include-cash  ikut hapus entri kas bulanan hasil seed
//                   (gaji/listrik/sewa dari Excel Agustus–November)
//
// Menu (Product) dan akun (User) TIDAK pernah dihapus.

import { PrismaClient } from '@prisma/client';
import { guardDb } from './lib/db-guard.mjs';

const prisma = new PrismaClient();
const args = new Set(process.argv.slice(2));
const APPLY = args.has('--yes');
const WITH_CASH = args.has('--include-cash');

const rp = (n) => 'Rp' + Number(n ?? 0).toLocaleString('id-ID');

async function main() {
  await guardDb({ action: 'menghapus data dummy', destructive: APPLY });

  const [seedTrx, realTrx, seedCash, realCash] = await Promise.all([
    prisma.transaction.findMany({
      where: { clientId: { startsWith: 'seed-' } },
      select: { total: true, status: true },
    }),
    prisma.transaction.count({ where: { NOT: { clientId: { startsWith: 'seed-' } } } }),
    prisma.cashEntry.findMany({
      where: { clientId: { startsWith: 'seed-' } },
      select: { amount: true, type: true, category: true },
    }),
    prisma.cashEntry.count({ where: { NOT: { clientId: { startsWith: 'seed-' } } } }),
  ]);

  const seedTotal = seedTrx.reduce((s, t) => s + t.total, 0);
  const seedVoid = seedTrx.filter((t) => t.status === 'VOID').length;

  console.log('\nIsi database sekarang:');
  console.log(`  Transaksi DUMMY (seed)   : ${seedTrx.length}  (${seedVoid} dibatalkan)  ${rp(seedTotal)}`);
  console.log(`  Transaksi ASLI           : ${realTrx}`);
  console.log(`  Kas DUMMY (seed)         : ${seedCash.length} entri  ${rp(seedCash.reduce((s, e) => s + e.amount, 0))}`);
  console.log(`  Kas ASLI                 : ${realCash}`);

  if (seedTrx.length === 0 && (!WITH_CASH || seedCash.length === 0)) {
    console.log('\n✓ Tidak ada data dummy yang tersisa. Tidak ada yang perlu dihapus.\n');
    return;
  }

  if (realTrx > 0) {
    console.log(`\n⚠ Ada ${realTrx} transaksi ASLI. Itu tidak akan dihapus (hanya yang berawalan "seed-").`);
  }

  if (!APPLY) {
    console.log('\n--- DRY RUN: belum ada yang dihapus ---');
    console.log(`Yang AKAN dihapus: ${seedTrx.length} transaksi dummy`);
    if (WITH_CASH) {
      console.log(`                 : ${seedCash.length} entri kas dummy`);
    } else {
      console.log(`Entri kas dummy (${seedCash.length}) TIDAK dihapus. Tambahkan --include-cash bila ingin ikut.`);
    }
    console.log('\nJalankan ulang dengan --yes untuk benar-benar menghapus:');
    console.log('  node --env-file=.env scripts/purge-demo-data.mjs --yes\n');
    return;
  }

  console.log('\nMenghapus...');
  const delTrx = await prisma.transaction.deleteMany({ where: { clientId: { startsWith: 'seed-' } } });
  console.log(`  ✓ ${delTrx.count} transaksi dummy dihapus (item ikut terhapus otomatis)`);

  if (WITH_CASH) {
    const delCash = await prisma.cashEntry.deleteMany({ where: { clientId: { startsWith: 'seed-' } } });
    console.log(`  ✓ ${delCash.count} entri kas dummy dihapus`);
  } else if (seedCash.length) {
    console.log(`  · ${seedCash.length} entri kas dummy dibiarkan (pakai --include-cash bila ingin dihapus)`);
  }

  // Ringkasan akhir
  const [trxLeft, cashLeft, products] = await Promise.all([
    prisma.transaction.count(),
    prisma.cashEntry.count(),
    prisma.product.count(),
  ]);
  console.log('\nSetelah pembersihan:');
  console.log(`  Transaksi tersisa : ${trxLeft}`);
  console.log(`  Kas tersisa       : ${cashLeft}`);
  console.log(`  Menu              : ${products} (tidak disentuh)`);
  console.log('\n✓ Selesai. Aplikasi siap diisi data asli.\n');
}

main()
  .catch((err) => {
    console.error('\n✗ Gagal:', err.message, '\n');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
