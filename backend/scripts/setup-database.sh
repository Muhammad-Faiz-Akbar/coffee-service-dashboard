#!/usr/bin/env bash
# Siapkan database baru: cek koneksi -> migrasi -> seed -> verifikasi isi.
#
# Pakai:
#   cd backend && ./scripts/setup-database.sh
#   cd backend && ./scripts/setup-database.sh --reset     # buat ulang data dummy
#
# Skrip TIDAK mencetak password. Kalau ada yang gagal, pesannya menunjuk ke
# bagian .env yang perlu diperbaiki.

set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

RESET="${1:-}"

if [ ! -f .env ]; then
  echo "✗ backend/.env belum ada."
  echo "  Salin dari .env.example lalu isi DATABASE_URL dan DIRECT_URL."
  exit 1
fi

if grep -q "<PASSWORD>" .env; then
  echo "✗ backend/.env masih berisi <PASSWORD>."
  echo "  Ganti dengan password database Supabase (encode @ -> %40 bila perlu)."
  exit 1
fi

echo "→ 1/3 Cek koneksi database"
if ! npx prisma migrate status >/tmp/_cs_migrate_status.txt 2>&1; then
  echo "✗ Tidak bisa terhubung / status migrasi gagal:"
  sed 's/:\/\/[^@]*@/:\/\/***@/g' /tmp/_cs_migrate_status.txt | tail -12
  echo
  echo "  Yang sering salah:"
  echo "   - pakai port 6543 (transaction pooler) padahal backend butuh 5432"
  echo "   - password belum di-encode (@ harus %40)"
  echo "   - host pooler region-nya beda"
  exit 1
fi
sed 's/:\/\/[^@]*@/:\/\/***@/g' /tmp/_cs_migrate_status.txt | tail -6

echo
echo "→ 2/3 Terapkan migrasi"
if ! npx prisma migrate deploy 2>&1 | sed 's/:\/\/[^@]*@/:\/\/***@/g' | tail -8; then
  echo "✗ migrate deploy gagal"
  exit 1
fi

echo
echo "→ 3/3 Seed data demo"
if [ "$RESET" = "--reset" ]; then
  npm run db:seed -- --reset 2>&1 | tail -8
else
  npm run db:seed 2>&1 | tail -8
fi

echo
echo "→ Verifikasi isi database"
node --env-file=.env scripts/db-report.mjs
