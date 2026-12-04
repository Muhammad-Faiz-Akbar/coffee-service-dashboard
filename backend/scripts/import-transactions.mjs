// Impor transaksi dari file CSV — memakai format yang SAMA dengan hasil
// Export aplikasi ("Detail Transaksi"), sehingga data bisa dipindahkan
// antar-database atau dimasukkan dari spreadsheet.
//
// Kolom yang diharapkan (urutan bebas, nama harus sama):
//   Tanggal, Jam, Kode, Kasir, Metode Bayar, Menu, Qty, Harga, Subtotal, Status, Catatan
//
// Hanya kolom Tanggal, Jam, Kode, Metode Bayar, Menu, Qty, Status yang dipakai.
// Harga & Subtotal diabaikan karena dihitung ulang dari data menu (harga saat ini),
// jadi tidak bisa dipalsukan lewat file.
//
// Jalankan dari folder backend:
//   node --env-file=.env scripts/import-transactions.mjs data.csv            # dry-run
//   node --env-file=.env scripts/import-transactions.mjs data.csv --yes      # simpan
//
// Opsi:
//   --yes                 benar-benar menyimpan (tanpa ini hanya memeriksa)
//   --cashier=<username>  akun kasir untuk transaksi impor (default: kasir)
//   --allow-missing       lewati baris yang menunya tidak ada (default: berhenti)
//
// Cara mendapat CSV-nya: aplikasi > Export Data > format CSV > centang
// "Detail Transaksi". Atau ekspor dari database lama sebelum dihapus.

import fs from 'node:fs';
import path from 'node:path';
import { PrismaClient } from '@prisma/client';
import { guardDb } from './lib/db-guard.mjs';

const prisma = new PrismaClient();
const argv = process.argv.slice(2);
const file = argv.find((a) => !a.startsWith('--'));
const APPLY = argv.includes('--yes');
const ALLOW_MISSING = argv.includes('--allow-missing');
const cashierOpt = argv.find((a) => a.startsWith('--cashier='))?.split('=')[1] || 'kasir';

const PAYMENT = { tunai: 'TUNAI', qris: 'QRIS', transfer: 'TRANSFER', cash: 'TUNAI' };

// ---------- CSV ----------
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const s = text.replace(/^\uFEFF/, ''); // buang BOM
  for (let i = 0; i < s.length; i += 1) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"') {
        if (s[i + 1] === '"') { cell += '"'; i += 1; } else { quoted = false; }
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell.length || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
const titleCase = (s) => s.replace(/\b\w/g, (c) => c.toUpperCase());

async function main() {
  if (!file) {
    console.error('✗ Sebutkan file CSV-nya.\n  Contoh: node --env-file=.env scripts/import-transactions.mjs transaksi.csv');
    process.exitCode = 1;
    return;
  }
  await guardDb({ action: 'mengimpor transaksi', destructive: APPLY });

  const full = path.resolve(file);
  if (!fs.existsSync(full)) {
    console.error(`✗ File tidak ditemukan: ${full}`);
    process.exitCode = 1;
    return;
  }

  const rows = parseCsv(fs.readFileSync(full, 'utf8'));
  if (rows.length < 2) {
    console.error('✗ File kosong atau tidak ada baris data.');
    process.exitCode = 1;
    return;
  }

  const header = rows[0].map(norm);
  const need = ['tanggal', 'jam', 'kode', 'metode bayar', 'menu', 'qty', 'status'];
  const missing = need.filter((h) => !header.includes(h));
  if (missing.length) {
    console.error('✗ Kolom wajib tidak ditemukan:', missing.join(', '));
    console.error('  Header terbaca:', rows[0].join(' | '));
    process.exitCode = 1;
    return;
  }
  const col = Object.fromEntries(header.map((h, i) => [h, i]));
  const get = (r, name) => r[col[name]] ?? '';

  // ---------- referensi ----------
  const products = await prisma.product.findMany({ select: { id: true, name: true, price: true, hpp: true } });
  // Urutan fallback: --cashier=... -> akun KASIR pertama -> akun apa pun
  const cashier =
    (await prisma.user.findUnique({ where: { username: cashierOpt } })) ||
    (await prisma.user.findFirst({ where: { role: 'KASIR' } })) ||
    (await prisma.user.findFirst());
  if (!cashier) {
    console.error('✗ Tidak ada akun pengguna di database. Jalankan seed akun dulu.');
    process.exitCode = 1;
    return;
  }
  const byName = new Map(products.map((p) => [norm(p.name), p]));

  // ---------- kelompokkan per transaksi ----------
  const groups = new Map(); // key -> { date, time, code, payment, note, items[] }
  let skippedVoid = 0;
  let skippedBad = 0;
  const unknown = new Map();

  rows.slice(1).forEach((r, idx) => {
    const line = idx + 2;
    const date = get(r, 'tanggal').trim();
    const time = get(r, 'jam').trim() || '12:00';
    const code = get(r, 'kode').trim();
    const status = norm(get(r, 'status'));
    const paymentRaw = norm(get(r, 'metode bayar'));
    const menu = get(r, 'menu').trim();
    const qty = Number(get(r, 'qty'));

    if (status.startsWith('batal')) { skippedVoid += 1; return; }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !code || !qty || qty < 1) {
      console.warn(`  ! baris ${line} dilewati: tanggal/kode/qty tidak valid`);
      skippedBad += 1;
      return;
    }
    const product = byName.get(norm(menu));
    if (!product) {
      unknown.set(menu, (unknown.get(menu) || 0) + 1);
      if (!ALLOW_MISSING) skippedBad += 1;
      return;
    }
    const payment = PAYMENT[paymentRaw];
    if (!payment) {
      console.warn(`  ! baris ${line} dilewati: metode bayar "${get(r, 'metode bayar')}" tidak dikenal`);
      skippedBad += 1;
      return;
    }

    const key = `${date}|${time}|${code}`;
    if (!groups.has(key)) {
      groups.set(key, {
        date, time, code, payment,
        note: get(r, 'catatan').trim() || null,
        items: [],
      });
    }
    groups.get(key).items.push({ product, qty });
  });

  if (unknown.size) {
    console.log('\n⚠ Menu berikut tidak ada di database:');
    for (const [name, n] of unknown) console.log(`   "${name}" (${n} baris)`);
    console.log('  Tambahkan menu itu dulu di halaman Menu & Harga, atau pakai --allow-missing.\n');
    if (!ALLOW_MISSING) {
      console.error('✗ Dibatalkan. Tidak ada data yang disimpan.');
      process.exitCode = 1;
      return;
    }
  }

  if (!groups.size) {
    console.log('Tidak ada baris valid untuk diimpor.');
    return;
  }

  // ---------- siapkan baris ----------
  // Cek duplikat lewat DUA kunci: clientId impor dan `code` transaksi.
  // `code` ikut terbawa di file export, jadi mengimpor ulang file yang sama
  // (atau memindahkan data yang sudah ada) tidak akan menggandakan transaksi.
  const existing = await prisma.transaction.findMany({ select: { clientId: true, code: true } });
  const existingClientIds = new Set(existing.map((t) => t.clientId));
  const existingCodes = new Set(existing.map((t) => t.code));

  const toCreate = [];
  let duplicate = 0;
  for (const g of groups.values()) {
    const clientId = `import-${g.code}`;
    if (existingClientIds.has(clientId) || existingCodes.has(g.code)) { duplicate += 1; continue; }
    const total = g.items.reduce((s, it) => s + it.product.price * it.qty, 0);
    const totalHpp = g.items.reduce((s, it) => s + it.product.hpp * it.qty, 0);
    toCreate.push({
      clientId,
      code: g.code,
      occurredAt: new Date(`${g.date}T${g.time}:00+07:00`),
      cashierId: cashier.id,
      paymentMethod: g.payment,
      note: g.note ?? 'Impor data',
      total,
      totalHpp,
      itemCount: g.items.reduce((s, it) => s + it.qty, 0),
      items: g.items.map((it) => ({
        productId: it.product.id,
        productName: it.product.name,
        price: it.product.price,
        hpp: it.product.hpp,
        qty: it.qty,
        subtotal: it.product.price * it.qty,
      })),
    });
  }

  const tanggalMin = toCreate.map((t) => t.occurredAt).sort((a, b) => a - b)[0];
  const tanggalMax = toCreate.map((t) => t.occurredAt).sort((a, b) => b - a)[0];
  const totalNilai = toCreate.reduce((s, t) => s + t.total, 0);

  console.log('\nRingkasan file:');
  console.log(`  baris data            : ${rows.length - 1}`);
  console.log(`  dibatalkan (dilewati) : ${skippedVoid}`);
  console.log(`  tidak valid           : ${skippedBad}`);
  console.log(`  transaksi siap impor  : ${toCreate.length}`);
  console.log(`  sudah ada (dilewati)  : ${duplicate}`);
  if (toCreate.length) {
    console.log(`  rentang tanggal       : ${tanggalMin.toISOString().slice(0, 10)} s/d ${tanggalMax.toISOString().slice(0, 10)}`);
    console.log(`  total nilai           : Rp${totalNilai.toLocaleString('id-ID')}`);
    console.log(`  kasir                 : ${cashier.name} (@${cashier.username})`);
  }

  if (!APPLY) {
    console.log('\n--- DRY RUN: belum ada yang disimpan ---');
    console.log('Jalankan ulang dengan --yes untuk menyimpan:');
    console.log(`  node --env-file=.env scripts/import-transactions.mjs ${file} --yes\n`);
    return;
  }

  console.log('\nMenyimpan...');
  let done = 0;
  for (const t of toCreate) {
    const { items, ...data } = t;
    await prisma.transaction.create({ data: { ...data, items: { create: items } } });
    done += 1;
    if (done % 100 === 0) console.log(`  ${done}/${toCreate.length}`);
  }
  console.log(`  ✓ ${done} transaksi tersimpan`);

  const after = await prisma.transaction.count();
  console.log(`\nTotal transaksi di database sekarang: ${after}`);
  console.log('Cek di aplikasi: Dashboard > pilih rentang tanggal yang sesuai.\n');
}

main()
  .catch((err) => {
    console.error('\n✗ Gagal:', err.message, '\n');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
