#!/usr/bin/env bash
# Verifikasi deployment Coffee Service (3 project Vercel).
#
# Pakai:
#   ./scripts/verify-deployment.sh
#   ./scripts/verify-deployment.sh https://fe.vercel.app https://be.vercel.app https://ai.vercel.app
#
# Tanpa argumen, skrip memakai URL default (akun lama). Setelah migrasi,
# jalankan dengan URL baru untuk memastikan semuanya tersambung.
#
# Exit code 0 = semua cek lulus. 1 = ada yang gagal (detailnya dicetak).

set -uo pipefail

FE="${1:-https://coffee-service-dashboard.vercel.app}"
BE="${2:-https://coffee-service-api.vercel.app}"
AI="${3:-https://coffee-service-ai.vercel.app}"

PASS=0
FAIL=0
WARN=0

ok()   { PASS=$((PASS+1)); printf '  \033[32m✓\033[0m %s\n' "$1"; }
bad()  { FAIL=$((FAIL+1)); printf '  \033[31m✗\033[0m %s\n' "$1"; }
warn() { WARN=$((WARN+1)); printf '  \033[33m!\033[0m %s\n' "$1"; }
head_() { printf '\n\033[1m%s\033[0m\n' "$1"; }

need() { command -v "$1" >/dev/null 2>&1 || { echo "butuh '$1' terpasang"; exit 1; }; }
need curl
need python3

code_of() { curl -s -o /dev/null -m 25 -w '%{http_code}' "$1"; }

echo "Frontend : $FE"
echo "Backend  : $BE"
echo "AI       : $AI"

# ---------------------------------------------------------------- frontend
head_ "1. Frontend"
FE_CODE=$(code_of "$FE/")
if [ "$FE_CODE" = "200" ]; then ok "halaman utama 200"; else bad "halaman utama -> $FE_CODE"; fi

HTML=$(curl -s -m 25 "$FE/" || true)
if printf '%s' "$HTML" | grep -qi "Coffee Service"; then ok "judul aplikasi muncul"; else bad "judul aplikasi tidak ditemukan"; fi

# URL backend yang benar-benar dipakai build frontend (dibekukan saat build).
# Catatan: Vite memecah bundle, dan URL API sering berada di chunk bersama
# (mis. ui-*.js), bukan di entry index-*.js. Jadi semua asset JS harus dicek.
ASSETS=$(printf '%s' "$HTML" | grep -oE '/assets/[A-Za-z0-9._-]+\.js' | sort -u)
if [ -n "$ASSETS" ]; then
  FOUND=""
  for a in $ASSETS; do
    J=$(curl -s -m 40 "$FE$a" || true)
    HIT=$(printf '%s' "$J" | grep -oE 'https://[a-z0-9.-]+\.vercel\.app' | sort -u || true)
    [ -n "$HIT" ] && FOUND="$FOUND$HIT
"
  done
  FOUND=$(printf '%s' "$FOUND" | sort -u | sed '/^$/d')
  if printf '%s' "$FOUND" | grep -qF "$BE"; then
    ok "bundle memanggil backend yang benar ($BE)"
  else
    bad "bundle TIDAK memanggil $BE"
    [ -n "$FOUND" ] && echo "     yang dipakai build: $(printf '%s' "$FOUND" | tr '\n' ' ')"
    echo "     -> perbaiki VITE_API_URL di project frontend lalu Redeploy"
  fi
else
  warn "tidak menemukan asset JS di HTML"
fi

# ----------------------------------------------------------------- backend
head_ "2. Backend"
HEALTH=$(curl -s -m 25 "$BE/api/v1/health" || true)
printf '%s' "$HEALTH" | python3 -c "
import json,sys
try: d=json.load(sys.stdin)
except Exception:
    print('BAD|respons health bukan JSON'); raise SystemExit(0)
dd=d.get('data',{})
print(('OK|api ok' if dd.get('api')=='ok' else 'BAD|api tidak ok'))
print(('OK|database terhubung' if dd.get('db')=='ok' else 'BAD|database TIDAK terhubung (cek DATABASE_URL)'))
" > /tmp/_cs_health.txt
while IFS='|' read -r lvl msg; do
  case "$lvl" in OK) ok "$msg";; BAD) bad "$msg";; esac
done < /tmp/_cs_health.txt

# Kredensial TIDAK ditulis di repo. Isi lewat environment:
#   VERIFY_USER=faiz VERIFY_PASS='...' ./scripts/verify-deployment.sh
# Kalau tidak diisi, pemeriksaan yang butuh login dilewati (bukan dianggap gagal),
# karena tidak adanya akun demo bukan berarti deployment rusak.
if [ -z "${VERIFY_USER:-}" ] || [ -z "${VERIFY_PASS:-}" ]; then
  warn "login dilewati — set VERIFY_USER dan VERIFY_PASS untuk memeriksa data & otorisasi"
  TOKEN=""
else
  LOGIN=$(curl -s -m 30 -X POST "$BE/api/v1/auth/login" -H 'Content-Type: application/json' \
    --data-binary "$(python3 -c 'import json,os;print(json.dumps({"username":os.environ["VERIFY_USER"],"password":os.environ["VERIFY_PASS"]}))')" || true)
  TOKEN=$(printf '%s' "$LOGIN" | python3 -c "
import json,sys
try: print(json.load(sys.stdin)['data']['token'])
except Exception: print('')
")
  if [ -n "$TOKEN" ]; then ok "login $VERIFY_USER berhasil"; else bad "login $VERIFY_USER gagal (cek username/password)"; fi
fi

if [ -n "$TOKEN" ]; then
  PROD=$(curl -s -m 30 -H "Authorization: Bearer $TOKEN" "$BE/api/v1/products" || true)
  NPROD=$(printf '%s' "$PROD" | python3 -c "
import json,sys
try:
    d=json.load(sys.stdin)['data']; p=d.get('products',d); print(len(p))
except Exception: print(0)
")
  if [ "${NPROD:-0}" -ge 1 ]; then ok "$NPROD menu tersedia di database"; else bad "database kosong — jalankan prisma migrate + seed"; fi

  NOAUTH=$(code_of "$BE/api/v1/reports/summary?from=2026-11-01&to=2026-11-02")
  if [ "$NOAUTH" = "401" ]; then ok "endpoint tanpa token ditolak 401"; else warn "endpoint tanpa token -> $NOAUTH (harusnya 401)"; fi
fi

# CORS: frontend harus diizinkan memanggil backend
CORS=$(curl -s -m 25 -D - -o /dev/null -H "Origin: $FE" "$BE/api/v1/health" | grep -i '^access-control-allow-origin' || true)
if printf '%s' "$CORS" | grep -qF "$FE"; then
  ok "CORS backend mengizinkan $FE"
else
  bad "CORS backend tidak mengizinkan $FE"
  echo "     -> set CORS_ORIGIN=$FE di project backend lalu Redeploy"
fi

# ---------------------------------------------------------------------- ai
head_ "3. AI service"
AIH=$(curl -s -m 30 "$AI/" || true)
printf '%s' "$AIH" | python3 -c "
import json,sys
try: d=json.load(sys.stdin)
except Exception:
    print('BAD|respons AI bukan JSON'); raise SystemExit(0)
print('OK|service hidup' if d.get('status')=='ok' else 'BAD|status bukan ok')
ver = d.get('version')
# Versi >= 1.1.0 = kode baru (RAG + model terlatih). Kalau field ini tidak ada,
# yang ter-deploy adalah commit lama, bukan sekadar folder models/ hilang.
if not ver:
    print('BAD|deployment masih KODE LAMA (tidak ada field version) -> redeploy dari commit main terbaru')
elif ver.split('.')[0] == '1' and int(ver.split('.')[1]) < 1:
    print(f'BAD|deployment versi {ver} = kode lama -> redeploy dari commit main terbaru')
else:
    print(f'OK|versi {ver}')
llm=d.get('llm','?')
if llm=='fallback-only':
    print('WARN|LLM mode cadangan -> GEMINI_API_KEY belum terbaca')
else:
    print(f'OK|LLM aktif: {llm}')
m=d.get('models') or {}
if 'models' not in d:
    print('BAD|field models tidak ada (kode lama, bukan masalah folder)')
else:
    print('OK|model intent termuat' if m.get('intent') else 'BAD|model intent TIDAK ada (folder models/ tidak ikut deploy)')
    print('OK|model sentimen termuat' if m.get('sentiment') else 'BAD|model sentimen TIDAK ada')
r=d.get('rag') or {}
if r.get('available'):
    print(f\"OK|RAG aktif ({r.get('chunks')} chunk, {r.get('index')}, {r.get('provider')})\")
else:
    print('BAD|RAG tidak aktif (index vektor tidak termuat)')
" > /tmp/_cs_ai.txt
while IFS='|' read -r lvl msg; do
  case "$lvl" in OK) ok "$msg";; WARN) warn "$msg";; BAD) bad "$msg";; esac
done < /tmp/_cs_ai.txt

# CORS: backend harus diizinkan memanggil AI.
# Catatan: pemanggilan backend->AI adalah server-to-server, jadi CORS tidak
# memblokir apa pun di sini. Ini hanya kebersihan konfigurasi, bukan kegagalan.
AICORS=$(curl -s -m 25 -D - -o /dev/null -H "Origin: $BE" "$AI/" | grep -i '^access-control-allow-origin' || true)
if printf '%s' "$AICORS" | grep -qF "$BE"; then
  ok "CORS AI mengizinkan $BE"
else
  warn "CORS AI tidak mengizinkan $BE (tidak memblokir, tapi sebaiknya diisi)"
  echo "     -> set CORS_ORIGIN=$BE di project ai-service lalu Redeploy"
fi

# RAG benar-benar menjawab
RAG=$(curl -s -m 30 -X POST "$AI/rag/search" -H 'Content-Type: application/json' \
  -d '{"query":"berapa harga es sanger cees","top_k":1}' || true)
TOPID=$(printf '%s' "$RAG" | python3 -c "
import json,sys
try: print(json.load(sys.stdin)['results'][0]['id'])
except Exception: print('')
")
if [ "$TOPID" = "menu-kopi" ]; then ok "retrieval RAG mengembalikan chunk yang benar"; else warn "retrieval RAG -> '${TOPID:-kosong}' (harusnya menu-kopi)"; fi

# ---------------------------------------------------------------- ringkasan
head_ "Ringkasan"
printf '  lulus: %d   gagal: %d   peringatan: %d\n' "$PASS" "$FAIL" "$WARN"
if [ "$FAIL" -gt 0 ]; then
  echo "  Ada yang gagal — lihat pesan '->' di atas."
  exit 1
fi
if [ "$WARN" -gt 0 ]; then
  echo "  Semua cek wajib lulus. Peringatan tidak memblokir tapi sebaiknya ditindak."
fi
exit 0
