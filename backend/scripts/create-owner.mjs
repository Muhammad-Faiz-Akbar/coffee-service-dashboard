// Membuat akun OWNER sungguhan dan (opsional) membuang akun demo.
//
// Akun demo dari prisma/seed.js bernama "owner" dan "kasir" dengan password
// yang tertulis di README publik. Skrip ini membuat akun owner baru dengan
// password acak yang kuat, lalu memindahkan seluruh jejak data akun demo
// ke akun baru sebelum menghapusnya — supaya tidak ada relasi yang menggantung.
//
// Jalankan dari folder backend:
//   npm run user:create-owner -- --username=faiz --name="Muhammad Faiz Akbar"
//   npm run user:create-owner -- --username=faiz --name="Faiz" --remove-demos --yes
//
// Opsi:
//   --username=<nama>   wajib. huruf kecil/angka/titik/underscore, 3–30 karakter
//   --name="<nama>"     wajib. nama tampilan, 2–50 karakter
//   --password=<pw>     opsional. kalau tidak diisi, dibuat otomatis (16 karakter)
//   --remove-demos      hapus akun demo "owner" dan "kasir"
//   --remove=a,b        hapus akun tertentu (dipisah koma)
//   --yes               wajib bersama --remove-*, untuk benar-benar menghapus
//
// Kalau akun dengan username itu sudah ada, password-nya diperbarui dan
// perannya dipastikan OWNER (tidak membuat duplikat).

import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const argv = process.argv.slice(2);
const opt = (name) => argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const flag = (name) => argv.includes(`--${name}`);

const DEMO = ['owner', 'kasir'];

// Tanpa karakter yang mudah tertukar saat diketik di HP: 0/O, 1/l/I
const ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generatePassword(length = 16) {
  const bytes = crypto.randomBytes(length);
  let out = '';
  for (let i = 0; i < length; i += 1) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out.match(/.{1,4}/g).join('-'); // dikelompokkan 4 huruf agar mudah diketik
}

const USERNAME_RE = /^[a-z0-9_.]{3,30}$/;

async function main() {
  const username = (opt('username') || '').trim().toLowerCase();
  const name = (opt('name') || '').trim();
  const given = opt('password');

  if (!username || !USERNAME_RE.test(username)) {
    console.error('✗ --username wajib: huruf kecil, angka, titik, atau underscore (3–30 karakter).');
    process.exitCode = 1;
    return;
  }
  if (name.length < 2 || name.length > 50) {
    console.error('✗ --name wajib: 2–50 karakter.');
    process.exitCode = 1;
    return;
  }
  if (given && (given.length < 6 || given.length > 72)) {
    console.error('✗ --password harus 6–72 karakter.');
    process.exitCode = 1;
    return;
  }

  const password = given || generatePassword();
  const passwordHash = await bcrypt.hash(password, 10);

  // Akun yang akan dibuang
  const toRemove = new Set();
  if (flag('remove-demos')) DEMO.forEach((u) => toRemove.add(u));
  (opt('remove') || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
    .forEach((u) => toRemove.add(u));
  toRemove.delete(username); // jangan hapus akun yang baru dibuat

  if (toRemove.size && !flag('yes')) {
    console.error(`✗ Penghapusan butuh --yes. Akan menghapus: ${[...toRemove].join(', ')}`);
    process.exitCode = 1;
    return;
  }

  // ---- buat / perbarui akun owner ----
  const existing = await prisma.user.findUnique({ where: { username } });
  const owner = await prisma.user.upsert({
    where: { username },
    update: { name, role: 'OWNER', active: true, passwordHash },
    create: { username, name, role: 'OWNER', active: true, passwordHash },
  });

  console.log(`\n${existing ? 'Diperbarui' : 'Dibuat'} akun OWNER:`);
  console.log(`  id        : ${owner.id}`);
  console.log(`  username  : ${owner.username}`);
  console.log(`  nama      : ${owner.name}`);
  console.log(`  peran     : ${owner.role}`);
  console.log(`  password  : ${password}${given ? '  (dari --password)' : '  (dibuat otomatis)'}`);

  // ---- pindahkan jejak data akun demo, lalu hapus ----
  if (toRemove.size) {
    const targets = await prisma.user.findMany({
      where: { username: { in: [...toRemove] }, NOT: { id: owner.id } },
      select: { id: true, username: true },
    });

    if (!targets.length) {
      console.log(`\nAkun yang mau dihapus tidak ditemukan: ${[...toRemove].join(', ')}`);
    }

    for (const t of targets) {
      const [trx, voided, cash, logs] = await Promise.all([
        prisma.transaction.updateMany({ where: { cashierId: t.id }, data: { cashierId: owner.id } }),
        prisma.transaction.updateMany({ where: { voidedById: t.id }, data: { voidedById: owner.id } }),
        prisma.cashEntry.updateMany({ where: { createdById: t.id }, data: { createdById: owner.id } }),
        prisma.aiLog.updateMany({ where: { userId: t.id }, data: { userId: owner.id } }),
      ]);
      await prisma.user.delete({ where: { id: t.id } });
      console.log(`\n  ✓ @${t.username} dihapus — riwayat dialihkan ke @${owner.username}`);
      console.log(`    ${trx.count} transaksi · ${voided.count} pembatalan · ${cash.count} entri kas · ${logs.count} log AI`);
    }
  }

  // ---- ringkasan ----
  const users = await prisma.user.findMany({
    select: { username: true, name: true, role: true, active: true },
    orderBy: { role: 'asc' },
  });
  console.log('\nAkun di database sekarang:');
  for (const u of users) console.log(`  ${u.active ? '●' : '○'} @${u.username} — ${u.name} (${u.role})`);

  if (!given) {
    console.log('\n⚠ Password di atas hanya ditampilkan sekali. Simpan di tempat aman,');
    console.log('  dan segera ganti setelah login pertama (Pengguna → akun sendiri → Ubah Password).');
  }
  console.log('');
}

main()
  .catch((err) => {
    console.error('\n✗ Gagal:', err.message, '\n');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
