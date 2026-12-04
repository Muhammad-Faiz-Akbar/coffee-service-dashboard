// Membersihkan sisa data pengujian dari database produksi sebelum pilot.
//
// Yang dihapus hanya transaksi VOID yang dibuat saat memverifikasi sistem
// (13 Nov & 3 Des 2026) dan satu entri kas uji. Transaksi hasil impor struk
// asli (clientId berawalan "import-") TIDAK disentuh.
//
//   npm run clean:test-residue            # lihat rencana
//   npm run clean:test-residue -- --yes   # hapus

import { PrismaClient } from '@prisma/client';
import { guardDb } from './lib/db-guard.mjs';

const prisma = new PrismaClient();
const APPLY = process.argv.includes('--yes');
const rp = (n) => 'Rp' + Number(n).toLocaleString('id-ID');

async function main() {
  await guardDb({ action: 'membersihkan sisa data uji', destructive: APPLY });

  const trx = await prisma.transaction.findMany({
    where: { status: 'VOID', NOT: { clientId: { startsWith: 'import-' } } },
    select: { id: true, code: true, occurredAt: true, total: true, items: { select: { productName: true } } },
    orderBy: { occurredAt: 'asc' },
  });

  // Data asli mulai 1 Des 2026 (struk POS). Entri kas sebelum itu pasti sisa
  // pengujian, karena November tidak punya penjualan sama sekali.
  const cash = await prisma.cashEntry.findMany({
    where: { occurredAt: { lt: new Date('2026-12-01T00:00:00+07:00') } },
    select: { id: true, category: true, amount: true, occurredAt: true, description: true },
  });

  console.log(`\nTransaksi VOID sisa uji : ${trx.length}`);
  for (const t of trx) {
    console.log(`  ${t.code}  ${t.occurredAt.toISOString().slice(0, 10)}  ${rp(t.total)}  [${t.items.map((i) => i.productName).join(', ')}]`);
  }
  console.log(`\nEntri kas sebelum 1 Des : ${cash.length}`);
  for (const c of cash) console.log(`  ${c.category} ${rp(c.amount)} ${c.occurredAt.toISOString().slice(0, 10)} — "${c.description}"`);

  const imported = await prisma.transaction.count({ where: { clientId: { startsWith: 'import-' } } });
  console.log(`\nTransaksi hasil impor   : ${imported} (TIDAK akan disentuh)`);

  if (!trx.length && !cash.length) {
    console.log('\n✓ Tidak ada sisa data uji.\n');
    return;
  }

  if (!APPLY) {
    console.log('\n--- DRY RUN: belum ada yang dihapus ---');
    console.log('Terapkan:  npm run clean:test-residue -- --yes\n');
    return;
  }

  const delTrx = await prisma.transaction.deleteMany({ where: { id: { in: trx.map((t) => t.id) } } });
  const delCash = await prisma.cashEntry.deleteMany({ where: { id: { in: cash.map((c) => c.id) } } });
  console.log(`\n  ✓ ${delTrx.count} transaksi void dihapus`);
  console.log(`  ✓ ${delCash.count} entri kas uji dihapus`);

  const [total, omzet] = await Promise.all([
    prisma.transaction.count(),
    prisma.transaction.aggregate({ where: { status: 'ACTIVE' }, _sum: { total: true } }),
  ]);
  console.log(`\nSekarang: ${total} transaksi · omzet ${rp(omzet._sum.total ?? 0)}\n`);
}

main()
  .catch((e) => { console.error('\n✗ Gagal:', e.message, '\n'); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
