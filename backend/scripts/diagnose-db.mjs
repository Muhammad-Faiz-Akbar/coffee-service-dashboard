// Diagnosa koneksi database tanpa membocorkan password.
// Menampilkan host/port/user, uji DNS, uji TCP, lalu memberi saran konkret.
//
// Jalankan dari folder backend:
//   node scripts/diagnose-db.mjs
//
// Password TIDAK pernah dicetak (diganti ***).

import dns from 'node:dns/promises';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';

const ENV = path.resolve('.env');

function parseEnv(file) {
  if (!fs.existsSync(file)) {
    console.error('✗ .env tidak ditemukan di', file);
    process.exit(1);
  }
  const out = {};
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

function describe(raw, name) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    console.log(`\n${name}: ✗ bukan URL valid`);
    return null;
  }
  const password = decodeURIComponent(u.password || '');
  const host = u.hostname;
  const port = u.port || '5432';
  const user = decodeURIComponent(u.username);
  const db = u.pathname.replace(/^\//, '') || 'postgres';

  console.log(`\n${name}`);
  console.log(`  host     : ${host}`);
  console.log(`  port     : ${port}`);
  console.log(`  user     : ${user}`);
  console.log(`  database : ${db}`);
  console.log(`  password : ${password ? `terisi (${password.length} karakter)` : '✗ KOSONG'}`);
  if (password.includes('<') || password.includes('PASSWORD')) {
    console.log(`  ✗ password masih placeholder — isi dengan password asli`);
  }
  // Karakter yang wajib di-encode di dalam URL
  if (/[@#/?]/.test(password)) {
    console.log(`  ! password berisi karakter khusus mentah (@ # / ?) — encode: @ -> %40, # -> %23, / -> %2F`);
  }
  return { host, port: Number(port), user, db, password };
}

async function checkDns(host) {
  let v4 = [];
  let v6 = [];
  try { v4 = await dns.resolve4(host); } catch { /* none */ }
  try { v6 = await dns.resolve6(host); } catch { /* none */ }
  if (!v4.length && !v6.length) {
    console.log(`  DNS  : ✗ tidak resolve (host salah / project tidak ada)`);
    return false;
  }
  console.log(`  DNS  : ✓ ${v4.length ? 'IPv4 ' + v4.slice(0, 2).join(', ') : ''}${v4.length && v6.length ? ' · ' : ''}${v6.length ? 'IPv6 ' + v6.slice(0, 1).join(', ') : ''}`);
  return true;
}

function tcp(host, port, timeout = 8000) {
  return new Promise((resolve) => {
    const sock = net.connect({ host, port });
    const done = (ok, err) => { sock.destroy(); resolve({ ok, err }); };
    sock.setTimeout(timeout);
    sock.once('connect', () => done(true));
    sock.once('timeout', () => done(false, 'timeout'));
    sock.once('error', (e) => done(false, e.code || e.message));
    sock.once('close', () => done(false, 'closed'));
  });
}

function verdict(info) {
  const tips = [];
  const { host, port, user } = info;

  if (host.startsWith('db.') && host.endsWith('.supabase.co')) {
    tips.push('Host `db.<ref>.supabase.co` adalah koneksi LANGSUNG. Supabase kini IPv6-only untuk mode itu,');
    tips.push('  jadi dari jaringan IPv4 akan gagal. Pakai host POOLER, bukan host langsung.');
  }
  if (!host.includes('pooler') && !host.startsWith('db.')) {
    tips.push('Host tidak mengandung "pooler" — pastikan kamu memilih tab "Session pooler", bukan "Direct connection".');
  }
  if (port === 6543) {
    tips.push('Port 6543 = transaction pooler. Untuk backend ini pakai SESSION pooler port 5432.');
  }
  if (!user.includes('.')) {
    tips.push('User pooler harus berbentuk `postgres.<project-ref>` (contoh: postgres.abcdefghijklmnop).');
  }
  if (host.includes('pooler') && user.includes('.')) {
    tips.push('Kalau host & user sudah benar tapi tetap "tenant/user not found", berarti REGION-nya salah.');
    tips.push('  Salin ulang host dari Supabase > Settings > Database > Connection string > ORM > Session pooler.');
  }
  return tips;
}

const env = parseEnv(ENV);
const entries = ['DATABASE_URL', 'DIRECT_URL'].filter((k) => env[k]);
if (!entries.length) {
  console.error('✗ DATABASE_URL / DIRECT_URL tidak ada di .env');
  process.exit(1);
}

const results = [];
for (const key of entries) {
  const info = describe(env[key], key);
  if (!info) continue;
  const okDns = await checkDns(info.host);
  if (okDns) {
    const r = await tcp(info.host, info.port);
    console.log(`  TCP  : ${r.ok ? '✓ port terbuka' : `✗ gagal (${r.err})`}`);
    results.push({ ...info, dns: true, tcp: r.ok });
  } else {
    console.log('  TCP  : dilewati');
    results.push({ ...info, dns: false, tcp: false });
  }
}

console.log('\nSaran:');
const allTips = new Set();
for (const r of results) verdict(r).forEach((t) => allTips.add(t));
if (!allTips.size) {
  console.log('  Host, port, dan user terlihat wajar. Kalau Prisma masih P1001, coba:');
  console.log('  - sementara matikan firewall/VPN, atau');
  console.log('  - salin ulang connection string dari dashboard (region bisa berubah).');
} else {
  for (const t of allTips) console.log('  - ' + t);
}
