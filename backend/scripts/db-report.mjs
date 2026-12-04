// Laporan isi database: jumlah baris per tabel + total bulanan,
// dibandingkan dengan angka Excel UMKM. Dipakai untuk memastikan database
// baru benar-benar berisi data yang sama dengan yang lama.
//
// Jalankan dari folder backend: node scripts/db-report.mjs

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Angka acuan dari PERHITUNGAN PENDAPTAN CEES-1.xlsx (diverifikasi ulang
// dengan openpyxl). Dipakai sebagai pembanding, bukan target yang dipaksakan.
const EXPECTED = {
  '2026-08': { sales: 7227000, hpp: 2647388, label: 'AGUSTUS' },
  '2026-09': { sales: 4762000, hpp: 1741811, label: 'SEPTEMBER' },
  '2026-10': { sales: 5421000, hpp: 1921988, label: 'OKTOBER' },
  '2026-11': { sales: 1669000, hpp: 599734, label: 'NOVEMBER' },
};

const rp = (n) => 'Rp' + (n ?? 0).toLocaleString('id-ID');

async function main() {
  const [users, products, trx, items, cash, aiLogs] = await Promise.all([
    prisma.user.count(),
    prisma.product.count(),
    prisma.transaction.count(),
    prisma.transactionItem.count(),
    prisma.cashEntry.count(),
    prisma.aiLog.count(),
  ]);

  console.log('  Tabel:');
  console.log(`    User              ${users}`);
  console.log(`    Product           ${products}`);
  console.log(`    Transaction       ${trx}`);
  console.log(`    TransactionItem   ${items}`);
  console.log(`    CashEntry         ${cash}`);
  console.log(`    AiLog             ${aiLogs}`);

  if (products === 0) {
    console.log('\n  ✗ Belum ada menu — seed belum berhasil.');
    process.exitCode = 1;
    return;
  }

  // Total bulanan dari transaksi aktif.
  // Kolom memakai camelCase berkutip karena skema Prisma tanpa @map.
  // `occurredAt` bertipe timestamp tanpa zona dan Prisma menyimpan UTC,
  // jadi harus dikonversi eksplisit: UTC -> Asia/Jakarta.
  const rows = await prisma.$queryRaw`
    SELECT to_char((("occurredAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Asia/Jakarta'), 'YYYY-MM') AS bulan,
           SUM(total)::bigint      AS sales,
           SUM("totalHpp")::bigint AS hpp,
           COUNT(*)::int           AS trx
    FROM "Transaction"
    WHERE status = 'ACTIVE'
    GROUP BY 1 ORDER BY 1
  `;

  console.log('\n  Total per bulan (transaksi aktif):');
  console.log('    bulan     transaksi        omzet            hpp      cocok');
  let mismatch = 0;
  for (const r of rows) {
    const e = EXPECTED[r.bulan];
    const sales = Number(r.sales);
    const hpp = Number(r.hpp);
    let flag = '—';
    if (e) {
      const ok = sales === e.sales && hpp === e.hpp;
      flag = ok ? '✓' : `✗ (acuan ${rp(e.sales)} / ${rp(e.hpp)})`;
      if (!ok) mismatch += 1;
    }
    console.log(
      `    ${r.bulan}   ${String(r.trx).padStart(4)}   ${rp(sales).padStart(14)}  ${rp(hpp).padStart(13)}   ${flag}`,
    );
  }

  const missing = Object.keys(EXPECTED).filter((m) => !rows.some((r) => r.bulan === m));
  if (missing.length) {
    console.log(`\n  ! Bulan belum ada datanya: ${missing.join(', ')}`);
  }
  if (mismatch) {
    console.log(`\n  ✗ ${mismatch} bulan tidak cocok dengan angka Excel.`);
    process.exitCode = 1;
  } else if (!missing.length) {
    console.log('\n  ✓ Semua bulan cocok dengan angka Excel UMKM.');
  }

  // Akun demo
  const demo = await prisma.user.findMany({ select: { username: true, role: true, active: true } });
  console.log('\n  Akun:', demo.map((u) => `${u.username}(${u.role}${u.active ? '' : ', nonaktif'})`).join(' · '));
}

main()
  .catch((err) => {
    console.error('  ✗ Gagal membaca database:', err.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
