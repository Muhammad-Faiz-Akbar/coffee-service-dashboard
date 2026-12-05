"""Tahap 1 — Preprocessing data transaksi menjadi data harian untuk forecasting.

Input : data/raw/transaksi.csv  (CSV "Detail transaksi" dari halaman Export / `npm run export:training`)
Output: data/processed/daily_sales.csv + reports/data_quality.json + reports/data_manifest.json

Langkah:
  1. Load & standarisasi nama kolom
  2. Deteksi asal baris: dummy (hasil seed) vs riil, dan tandai bila tercampur
  3. Validasi tipe data (tanggal, angka)
  4. Cleaning: rapikan nama menu (spasi/kapitalisasi), buang transaksi dibatalkan,
     buang qty <= 0 / harga tidak valid, buang duplikat baris
  5. Cek konsistensi: subtotal == qty x harga
  6. Agregasi per hari: omzet (sales), cup, jumlah transaksi
  7. Lengkapi tanggal yang bolong (hari tanpa penjualan = 0) agar deret waktu kontinu
  8. Tulis manifest: hash sumber, jumlah baris per status, rentang tanggal, hash output

Jalankan:  python -m training.prepare_data            (lembut — kompatibel alur lama)
           python -m training.prepare_data --strict   (gagal keras bila ada baris diperbaiki)

Kode keluar:
  0  sukses
  1  tidak ada baris bersih sama sekali (data tidak bisa dipakai)
  2  --strict: ada baris dibuang/diperbaiki (lihat reports/data_quality.json)
  3  --strict: data mencampur dummy dan riil
"""

from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw" / "transaksi.csv"
OUT = ROOT / "data" / "processed" / "daily_sales.csv"
REPORT = ROOT / "reports" / "data_quality.json"
MANIFEST = ROOT / "reports" / "data_manifest.json"

PIPELINE_VERSION = "1.0.0"

EXIT_OK = 0
EXIT_NO_DATA = 1
EXIT_STRICT = 2
EXIT_MIXED = 3

# Perbaikan yang membuat --strict gagal. Baris "Dibatalkan" TIDAK termasuk:
# itu data sah yang memang harus diabaikan rekap.
STRICT_KEYS = ("invalid_date", "invalid_number", "non_positive_qty", "duplicate_rows", "subtotal_mismatch")

COLUMN_MAP = {
    "Tanggal": "date", "Jam": "time", "Kode": "code", "Kasir": "cashier", "Metode Bayar": "payment",
    "Menu": "product", "Qty": "qty", "Harga": "price", "Subtotal": "subtotal", "Status": "status", "Catatan": "note",
}


def sha256_file(path: Path) -> str:
    """Hash isi file — supaya manifest bisa membuktikan data mana yang diproses."""
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def load_raw(path: Path = RAW) -> pd.DataFrame:
    df = pd.read_csv(path, encoding="utf-8-sig")
    missing = [c for c in COLUMN_MAP if c not in df.columns]
    if missing:
        raise ValueError(f"Kolom wajib tidak ada di {path.name}: {missing}")
    return df.rename(columns=COLUMN_MAP)


def clean(df: pd.DataFrame) -> tuple[pd.DataFrame, dict]:
    q: dict = {"rows_raw": int(len(df))}

    # Asal baris dinilai dari baris MENTAH: yang menentukan campuran data adalah
    # isi file, bukan sisa setelah baris rusak dibuang.
    dummy_mask = df["note"].astype(str).str.contains("dummy", case=False, regex=False)
    q["dummy_rows"] = int(dummy_mask.sum())
    q["real_rows"] = q["rows_raw"] - q["dummy_rows"]
    q["is_dummy"] = bool(q["dummy_rows"] > 0)
    q["mixed"] = bool(q["dummy_rows"] > 0 and q["real_rows"] > 0)

    df = df.copy()
    df["date"] = pd.to_datetime(df["date"], errors="coerce")
    for col in ["qty", "price", "subtotal"]:
        df[col] = pd.to_numeric(df[col], errors="coerce")
    q["invalid_date"] = int(df["date"].isna().sum())
    q["invalid_number"] = int(df[["qty", "price", "subtotal"]].isna().any(axis=1).sum())
    df = df.dropna(subset=["date", "qty", "price", "subtotal"])

    # nama menu: hapus spasi berlebih & samakan kapitalisasi ("Ice black Tea " -> "Ice Black Tea")
    before = df["product"].nunique()
    df["product"] = df["product"].astype(str).str.strip().str.replace(r"\s+", " ", regex=True).str.title()
    q["product_names_merged"] = int(before - df["product"].nunique())

    q["voided_rows"] = int((df["status"] != "Selesai").sum())
    df = df[df["status"] == "Selesai"]

    q["non_positive_qty"] = int((df["qty"] <= 0).sum())
    df = df[(df["qty"] > 0) & (df["price"] >= 0)]

    dup = df.duplicated(subset=["code", "product", "qty", "subtotal"])
    q["duplicate_rows"] = int(dup.sum())
    df = df[~dup]

    mismatch = (df["qty"] * df["price"] - df["subtotal"]).abs() > 0.5
    q["subtotal_mismatch"] = int(mismatch.sum())
    df.loc[mismatch, "subtotal"] = df.loc[mismatch, "qty"] * df.loc[mismatch, "price"]

    q["rows_clean"] = int(len(df))
    q["rows_dropped"] = q["rows_raw"] - q["rows_clean"]
    return df, q


def to_daily(df: pd.DataFrame) -> pd.DataFrame:
    if df.empty:
        raise ValueError("Tidak ada baris bersih setelah cleaning — data tidak bisa dijadikan deret harian.")
    daily = (
        df.groupby(df["date"].dt.normalize())
        .agg(sales=("subtotal", "sum"), cups=("qty", "sum"), transactions=("code", "nunique"))
        .reset_index()
    )
    full = pd.DataFrame({"date": pd.date_range(daily["date"].min(), daily["date"].max(), freq="D")})
    daily = full.merge(daily, on="date", how="left").fillna({"sales": 0, "cups": 0, "transactions": 0})
    daily[["sales", "cups", "transactions"]] = daily[["sales", "cups", "transactions"]].astype(int)
    return daily


def _display_path(path: Path) -> str:
    """Path relatif ke folder ai-service bila memungkinkan, agar manifest tidak
    membocorkan path pribadi mesin pengembang di repo publik."""
    try:
        return path.resolve().relative_to(ROOT).as_posix()
    except ValueError:
        return path.as_posix()


def build_manifest(raw_path: Path, quality: dict, out_path: Path, strict: bool, violations: dict) -> dict:
    """Jejak asal data: dari file mana, seberapa bersih, jadi apa."""
    status = "mixed" if quality["mixed"] else ("dummy" if quality["is_dummy"] else "real")
    return {
        "pipeline": "training/prepare_data.py",
        "pipeline_version": PIPELINE_VERSION,
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "status": status,
        "mixed": quality["mixed"],
        "dummy_rows": quality["dummy_rows"],
        "real_rows": quality["real_rows"],
        "source": {
            "file": _display_path(raw_path),
            "sha256": sha256_file(raw_path),
            "bytes": raw_path.stat().st_size,
            "rows_raw": quality["rows_raw"],
        },
        "clean": {
            "rows_raw": quality["rows_raw"],
            "rows_clean": quality["rows_clean"],
            "rows_dropped": quality["rows_dropped"],
            "repairs": {k: quality.get(k, 0) for k in STRICT_KEYS},
        },
        "date_range": {"start": quality["date_start"], "end": quality["date_end"]},
        "output": {
            "file": _display_path(out_path),
            "sha256": sha256_file(out_path) if out_path.exists() else None,
            "rows": quality["days"],
            "total_sales": quality["total_sales"],
            "total_cups": quality["total_cups"],
        },
        "strict": {"enabled": strict, "passed": not violations, "violations": violations},
    }


def _write_reports(report_path: Path, manifest_path: Path, quality: dict, manifest: dict) -> None:
    report_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    report_path.write_text(json.dumps(quality, indent=2, ensure_ascii=False), encoding="utf-8", newline="\n")
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8", newline="\n")


def main(
    raw_path: Path | None = None,
    out_path: Path | None = None,
    report_path: Path | None = None,
    manifest_path: Path | None = None,
    strict: bool = False,
) -> dict:
    raw_path = Path(raw_path or RAW)
    out_path = Path(out_path or OUT)
    report_path = Path(report_path or REPORT)
    manifest_path = Path(manifest_path or MANIFEST)

    raw = load_raw(raw_path)
    df, quality = clean(raw)

    if quality["rows_clean"] == 0:
        quality.update(days=0, zero_sales_days=0, date_start="", date_end="", total_sales=0, total_cups=0)
        manifest = build_manifest(raw_path, quality, out_path, strict, {})
        manifest["output"] = {"file": _display_path(out_path), "sha256": None, "rows": 0}
        _write_reports(report_path, manifest_path, quality, manifest)
        print(f"✗ 0/{quality['rows_raw']} baris bersih — tidak ada yang bisa diolah.")
        raise SystemExit(EXIT_NO_DATA)

    daily = to_daily(df)
    quality.update(
        days=int(len(daily)),
        zero_sales_days=int((daily["sales"] == 0).sum()),
        date_start=str(daily["date"].min().date()),
        date_end=str(daily["date"].max().date()),
        total_sales=int(daily["sales"].sum()),
        total_cups=int(daily["cups"].sum()),
    )

    violations = {k: quality[k] for k in STRICT_KEYS if quality.get(k)}
    if strict and (violations or quality["mixed"]):
        manifest = build_manifest(raw_path, quality, out_path, strict, violations)
        manifest["output"] = {"file": _display_path(out_path), "sha256": None, "rows": None}
        _write_reports(report_path, manifest_path, quality, manifest)
        if violations:
            print("✗ --strict: data tidak bersih, deret harian TIDAK ditulis.")
            for key, value in violations.items():
                print(f"    {key}: {value}")
        if quality["mixed"]:
            print(f"✗ --strict: data mencampur {quality['dummy_rows']} baris dummy dan {quality['real_rows']} baris riil.")
        print(f"  Diagnosis: {report_path}  |  {manifest_path}")
        raise SystemExit(EXIT_MIXED if quality["mixed"] else EXIT_STRICT)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    daily.assign(date=daily["date"].dt.strftime("%Y-%m-%d")).to_csv(out_path, index=False, lineterminator="\n")
    manifest = build_manifest(raw_path, quality, out_path, strict, violations)
    _write_reports(report_path, manifest_path, quality, manifest)

    print(f"✓ {quality['rows_clean']}/{quality['rows_raw']} baris bersih → {quality['days']} hari ({quality['date_start']} s/d {quality['date_end']})")
    print(f"  Disimpan: {out_path}  |  Laporan kualitas: {report_path}")
    print(f"  Manifest: {manifest_path} (status: {manifest['status']})")
    if quality["mixed"]:
        print("  ⚠ Data MENCAMPUR dummy dan riil — training akan menolak sampai dipisahkan.")
    elif quality["is_dummy"]:
        print("  ⚠ Data berlabel DUMMY — metrik model hanya ilustrasi, ulangi training dengan data riil.")
    return quality


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--raw", type=Path, default=RAW, help="CSV transaksi masukan")
    ap.add_argument("--out", type=Path, default=OUT, help="CSV deret harian keluaran")
    ap.add_argument("--report", type=Path, default=REPORT, help="laporan kualitas (JSON)")
    ap.add_argument("--manifest", type=Path, default=MANIFEST, help="manifest asal-usul (JSON)")
    ap.add_argument("--strict", action="store_true", help="gagal keras bila ada baris dibuang/diperbaiki atau data campuran")
    return ap.parse_args(argv)


if __name__ == "__main__":
    args = parse_args()
    main(raw_path=args.raw, out_path=args.out, report_path=args.report, manifest_path=args.manifest, strict=args.strict)