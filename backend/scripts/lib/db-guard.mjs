// Pengaman database: memberi tahu Anda sedang menunjuk database mana, dan
// menolak perintah berbahaya bila ternyata itu database PRODUKSI.
//
// Latar belakang: pengembangan dan produksi sempat memakai database yang sama.
// Satu `db:seed --reset` atau `db:purge-demo --yes` bisa menghapus penjualan
// nyata UMKM tanpa peringatan.
//
// Cara pakai di skrip lain:
//   import { guardDb } from './lib/db-guard.mjs';
//   await guardDb({ action: 'menghapus data dummy', destructive: true });
//
// Isi PROD_DB_REF di .env dengan project ref Supabase produksi.
// Tanpa PROD_DB_REF, pengaman ini hanya melaporkan, tidak memblokir.

const RED = '\x1b[31m';
const YELLOW = '\x1b[33m';
const GREEN = '\x1b[32m';
const DIM = '\x1b[2m';
const RESET = '\x1b[0m';

// Placeholder seperti "<ref-produksi>" (dari file contoh) harus dianggap
// BELUM DIISI. Kalau tidak, pengaman diam-diam tidak aktif: ref tidak akan
// pernah cocok, sehingga perintah berbahaya lolos tanpa peringatan.
const isPlaceholder = (v) => !v || /^<.*>$/.test(v.trim());

export function dbInfo(url = process.env.DATABASE_URL || '') {
  const ref = url.match(/postgres\.([a-z0-9]+):/)?.[1] ?? null;
  const port = url.match(/:(\d{4,5})\/postgres/)?.[1] ?? null;
  const host = url.match(/@([^:/]+)/)?.[1] ?? null;
  const prodRef = process.env.PROD_DB_REF;
  const known = !isPlaceholder(prodRef);
  return {
    ref,
    port,
    host,
    prodRefKnown: known,
    mode: port === '6543' ? 'transaction' : port === '5432' ? 'session' : 'tidak dikenal',
    isProduction: Boolean(ref && known && ref === prodRef.trim()),
  };
}

function banner(info) {
  const label = info.isProduction
    ? `${RED}PRODUKSI — data UMKM sungguhan${RESET}`
    : info.prodRefKnown
      ? `${GREEN}bukan produksi${RESET}`
      : `${YELLOW}PROD_DB_REF belum diisi (masih placeholder) — pengaman TIDAK aktif${RESET}`;
  console.log(`${DIM}database  :${RESET} ${info.ref ?? '?'} · port ${info.port ?? '?'} (${info.mode}) · ${label}`);
}

/**
 * @param {{ action: string, destructive?: boolean }} opts
 */
export async function guardDb({ action, destructive = false }) {
  const info = dbInfo();
  banner(info);

  if (!info.ref) {
    console.warn(`${YELLOW}⚠ DATABASE_URL tidak terbaca. Pastikan .env sudah diisi.${RESET}\n`);
    return;
  }

  if (!info.prodRefKnown && destructive) {
    console.warn(
      `${YELLOW}⚠ Pengaman tidak aktif: PROD_DB_REF belum diisi dengan benar.${RESET}\n` +
        '  Tanpa itu, perintah destruktif TIDAK bisa membedakan produksi dari pengembangan.\n' +
        '  Isi PROD_DB_REF di file env yang sedang dipakai (lihat docs/STAGING-SETUP.md).\n',
    );
  }

  if (!info.isProduction) {
    console.log('');
    return;
  }

  const forced = process.argv.includes('--force-prod');

  if (!destructive) {
    console.warn(
      `${YELLOW}⚠ Anda bekerja di database PRODUKSI.${RESET} ` +
        'Perintah ini hanya membaca, jadi dijalankan.\n',
    );
    return;
  }

  if (forced) {
    console.warn(
      `${RED}⚠ --force-prod diberikan. Melanjutkan "${action}" DI DATABASE PRODUKSI.${RESET}\n`,
    );
    return;
  }

  console.error(
    `${RED}✗ Diblokir: "${action}" akan mengubah database PRODUKSI.${RESET}\n\n` +
      '  Ini database yang dipakai UMKM. Data penjualan nyata bisa hilang dan\n' +
      '  tidak ada tombol undo.\n\n' +
      '  Yang biasanya Anda maksud:\n' +
      '    · untuk mencoba-coba  -> arahkan .env ke database pengembangan\n' +
      '    · sungguh mengerjakan ini di produksi -> tambahkan --force-prod\n\n' +
      '  Panduan memisahkan database: docs/STAGING-SETUP.md\n',
  );
  process.exit(1);
}

// Dipanggil langsung lewat `npm run db:which`
if (import.meta.url === `file://${process.argv[1]}`) {
  const info = dbInfo();
  banner(info);
  console.log(`\n  host    : ${info.host ?? '?'}`);
  console.log(`  ref     : ${info.ref ?? '?'}`);
  console.log(`  port    : ${info.port ?? '?'} → ${info.mode}`);
  console.log(`  produksi: ${info.isProduction ? 'YA' : process.env.PROD_DB_REF ? 'tidak' : 'tidak diketahui'}`);
  if (!process.env.PROD_DB_REF) {
    console.log(`\n  ${YELLOW}Isi PROD_DB_REF di .env agar pengaman bisa membedakan produksi.${RESET}`);
  }
  console.log('');
}
