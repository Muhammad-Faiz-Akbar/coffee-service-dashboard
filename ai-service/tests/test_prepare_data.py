"""Uji karakterisasi pipeline preprocessing transaksi → deret harian.

Fokus: mengunci perilaku `training/prepare_data.py` SEBELUM data dummy
berganti ke data riil. Setiap kasus di bawah adalah cara data bisa rusak
diam-diam (baris hilang, subtotal diubah, dummy bercampur riil) tanpa
mengubah exit code.

Tidak menyentuh database, API key, atau artefak repo: semua output
diarahkan ke `tmp_path`.
"""

from __future__ import annotations

import json
from pathlib import Path

import pandas as pd
import pytest

from training import prepare_data
from training.quality_gate import check_trainable

ROOT = Path(__file__).resolve().parent.parent
COMMITTED_RAW = ROOT / "data" / "raw" / "transaksi.csv"
COMMITTED_DAILY = ROOT / "data" / "processed" / "daily_sales.csv"

HEADER = [
    "Tanggal", "Jam", "Kode", "Kasir", "Metode Bayar", "Menu",
    "Qty", "Harga", "Subtotal", "Status", "Catatan",
]


def row(
    tanggal: str = "2026-08-01",
    jam: str = "09:00",
    kode: str = "TRX-260801-S0001",
    menu: str = "Es Kopi Susu",
    qty: object = 1,
    harga: object = 15000,
    subtotal: object | None = None,
    status: str = "Selesai",
    catatan: str = "",
    kasir: str = "Kasir 1",
    metode: str = "Tunai",
) -> dict:
    """Satu baris CSV 'Detail transaksi'. `subtotal=None` → qty × harga."""
    sub = qty * harga if subtotal is None and isinstance(qty, int) and isinstance(harga, int) else subtotal
    return {
        "Tanggal": tanggal, "Jam": jam, "Kode": kode, "Kasir": kasir,
        "Metode Bayar": metode, "Menu": menu, "Qty": qty, "Harga": harga,
        "Subtotal": sub, "Status": status, "Catatan": catatan,
    }


def write_csv(path: Path, rows: list[dict], *, bom: bool = True, eol: str = "\n") -> Path:
    df = pd.DataFrame(rows, columns=HEADER)
    path.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(path, index=False, encoding="utf-8-sig" if bom else "utf-8", lineterminator=eol)
    return path


@pytest.fixture
def clean_file(tmp_path: Path) -> Path:
    return write_csv(tmp_path / "bersih.csv", [
        row(tanggal="2026-08-01", kode="TRX-1", qty=1, harga=15000),
        row(tanggal="2026-08-01", jam="10:00", kode="TRX-2", menu="Teh", qty=2, harga=5000),
        row(tanggal="2026-08-03", kode="TRX-3", qty=3, harga=10000),
    ])


def paths(tmp_path: Path) -> dict:
    return {
        "out_path": tmp_path / "out" / "daily_sales.csv",
        "report_path": tmp_path / "out" / "data_quality.json",
        "manifest_path": tmp_path / "out" / "data_manifest.json",
    }


# --- 1. kontrak kolom -------------------------------------------------------

def test_kolom_wajib_hilang_gagal_keras(tmp_path: Path):
    bad = tmp_path / "tanpa_kolom.csv"
    pd.DataFrame([{"Tanggal": "2026-08-01", "Menu": "Es Kopi"}]).to_csv(bad, index=False)
    with pytest.raises(ValueError, match="Kolom wajib"):
        prepare_data.load_raw(bad)


def test_bom_dan_crlf_terbaca(tmp_path: Path):
    p = write_csv(tmp_path / "crlf.csv", [row(kode="TRX-1")], bom=True, eol="\r\n")
    df = prepare_data.load_raw(p)
    assert list(df.columns)[:3] == ["date", "time", "code"]
    assert len(df) == 1


# --- 2. pembersihan ---------------------------------------------------------

def test_data_bersih_tidak_ada_perbaikan(clean_file: Path):
    df, q = prepare_data.clean(prepare_data.load_raw(clean_file))
    assert q["rows_raw"] == 3 and q["rows_clean"] == 3
    assert q["rows_dropped"] == 0
    for key in ("invalid_date", "invalid_number", "non_positive_qty", "duplicate_rows", "subtotal_mismatch"):
        assert q[key] == 0, key


def test_transaksi_dibatalkan_dibuang(tmp_path: Path):
    p = write_csv(tmp_path / "void.csv", [
        row(kode="TRX-1"),
        row(kode="TRX-2", status="Dibatalkan", catatan="salah input"),
    ])
    df, q = prepare_data.clean(prepare_data.load_raw(p))
    assert q["voided_rows"] == 1
    assert q["rows_clean"] == 1
    assert set(df["code"]) == {"TRX-1"}


def test_duplikat_dibuang(tmp_path: Path):
    dup = row(kode="TRX-1", qty=2, harga=10000)
    p = write_csv(tmp_path / "dup.csv", [dup, dict(dup)])
    df, q = prepare_data.clean(prepare_data.load_raw(p))
    assert q["duplicate_rows"] == 1
    assert q["rows_clean"] == 1


def test_qty_dan_harga_tidak_valid(tmp_path: Path):
    p = write_csv(tmp_path / "rusak.csv", [
        row(kode="TRX-1"),
        row(kode="TRX-2", qty=0),
        row(kode="TRX-3", qty=-2, subtotal=-30000),
        row(kode="TRX-4", qty="abc", subtotal="abc"),
        row(kode="TRX-5", harga=-5000, subtotal=-5000),
    ])
    df, q = prepare_data.clean(prepare_data.load_raw(p))
    assert q["non_positive_qty"] == 2          # qty 0 dan -2
    assert q["invalid_number"] == 1            # qty "abc"
    assert q["rows_clean"] == 1
    assert set(df["code"]) == {"TRX-1"}


def test_tanggal_invalid_dibuang(tmp_path: Path):
    p = write_csv(tmp_path / "tanggal.csv", [
        row(kode="TRX-1"),
        row(kode="TRX-2", tanggal="31-02-2026"),
        row(kode="TRX-3", tanggal=""),
    ])
    df, q = prepare_data.clean(prepare_data.load_raw(p))
    assert q["invalid_date"] == 2
    assert q["rows_clean"] == 1


def test_subtotal_tidak_konsisten_diperbaiki(tmp_path: Path):
    p = write_csv(tmp_path / "subtotal.csv", [row(kode="TRX-1", qty=2, harga=10000, subtotal=15000)])
    df, q = prepare_data.clean(prepare_data.load_raw(p))
    assert q["subtotal_mismatch"] == 1
    assert int(df.iloc[0]["subtotal"]) == 20000


def test_semua_baris_batal_gagal_keras(tmp_path: Path):
    p = write_csv(tmp_path / "kosong.csv", [row(kode="TRX-1", status="Dibatalkan")])
    df, q = prepare_data.clean(prepare_data.load_raw(p))
    assert q["rows_clean"] == 0
    with pytest.raises(ValueError, match="Tidak ada baris bersih"):
        prepare_data.to_daily(df)


# --- 3. dummy vs riil -------------------------------------------------------

def test_file_dummy_murni(tmp_path: Path):
    p = write_csv(tmp_path / "dummy.csv", [row(catatan="Data dummy"), row(kode="TRX-2", catatan="Data dummy")])
    _, q = prepare_data.clean(prepare_data.load_raw(p))
    assert q["is_dummy"] is True
    assert q["dummy_rows"] == 2 and q["real_rows"] == 0
    assert q["mixed"] is False


def test_file_riil_murni(tmp_path: Path):
    p = write_csv(tmp_path / "riil.csv", [row(), row(kode="TRX-2", catatan="pesanan pagi")])
    _, q = prepare_data.clean(prepare_data.load_raw(p))
    assert q["is_dummy"] is False
    assert q["dummy_rows"] == 0 and q["real_rows"] == 2
    assert q["mixed"] is False


def test_campuran_dummy_dan_riil_ditandai(tmp_path: Path):
    p = write_csv(tmp_path / "campur.csv", [
        row(kode="TRX-1", catatan="Data dummy (seed)"),
        row(kode="IMP-1", catatan=""),
    ])
    _, q = prepare_data.clean(prepare_data.load_raw(p))
    assert q["mixed"] is True
    assert q["dummy_rows"] == 1 and q["real_rows"] == 1


# --- 4. CLI: --strict, manifest, keluaran -----------------------------------

def test_strict_lolos_data_bersih(clean_file: Path, tmp_path: Path):
    p = paths(tmp_path)
    prepare_data.main(raw_path=clean_file, strict=True, **p)
    assert p["out_path"].exists()
    assert json.loads(p["manifest_path"].read_text(encoding="utf-8"))["strict"]["passed"] is True


def test_strict_gagal_pada_satu_baris_rusak(tmp_path: Path):
    bad = write_csv(tmp_path / "raw.csv", [row(kode="TRX-1"), row(kode="TRX-2", qty="abc", subtotal="abc")])
    p = paths(tmp_path)
    with pytest.raises(SystemExit) as exc:
        prepare_data.main(raw_path=bad, strict=True, **p)
    assert exc.value.code == prepare_data.EXIT_STRICT
    # tidak boleh meninggalkan deret harian yang tampak sah
    assert not p["out_path"].exists()
    report = json.loads(p["report_path"].read_text(encoding="utf-8"))
    assert report["invalid_number"] == 1


def test_strict_gagal_pada_data_campuran(tmp_path: Path):
    mixed = write_csv(tmp_path / "raw.csv", [
        row(kode="TRX-1", catatan="Data dummy"),
        row(kode="IMP-1", catatan=""),
    ])
    p = paths(tmp_path)
    with pytest.raises(SystemExit) as exc:
        prepare_data.main(raw_path=mixed, strict=True, **p)
    assert exc.value.code == prepare_data.EXIT_MIXED


def test_mode_lembut_tetap_exit_0_untuk_data_rusak(tmp_path: Path):
    bad = write_csv(tmp_path / "raw.csv", [row(kode="TRX-1"), row(kode="TRX-2", qty="abc", subtotal="abc")])
    p = paths(tmp_path)
    prepare_data.main(raw_path=bad, **p)  # default: lembut, kompatibel alur lama
    assert p["out_path"].exists()


def test_manifest_merekam_asal_dan_hasil(tmp_path: Path):
    p = paths(tmp_path)
    src = write_csv(tmp_path / "raw.csv", [row(), row(kode="TRX-2", tanggal="2026-08-02")])
    prepare_data.main(raw_path=src, **p)

    m = json.loads(p["manifest_path"].read_text(encoding="utf-8"))
    assert m["pipeline_version"] == prepare_data.PIPELINE_VERSION
    assert m["source"]["rows_raw"] == 2
    assert len(m["source"]["sha256"]) == 64
    assert m["status"] == "real"
    assert m["dummy_rows"] == 0 and m["real_rows"] == 2
    assert m["mixed"] is False
    assert m["date_range"] == {"start": "2026-08-01", "end": "2026-08-02"}
    assert m["output"]["rows"] == 2
    assert len(m["output"]["sha256"]) == 64
    assert len(m["source"]["sha256"]) == len(m["output"]["sha256"]) == 64
    assert src.exists()


# --- 5. gerbang training ----------------------------------------------------

def test_gerbang_menolak_data_campuran():
    blockers = check_trainable({"mixed": True, "is_dummy": True}, days=120)
    assert any("campur" in b.lower() for b in blockers)


def test_gerbang_menolak_riwayat_kurang():
    blockers = check_trainable({"mixed": False, "is_dummy": False}, days=4)
    assert any("hari" in b.lower() for b in blockers)


def test_gerbang_meloloskan_data_riil_cukup():
    assert check_trainable({"mixed": False, "is_dummy": False}, days=120) == []


def test_gerbang_hanya_peringatan_untuk_dummy():
    assert check_trainable({"mixed": False, "is_dummy": True}, days=120) == []


def test_gerbang_kompatibel_dengan_laporan_lama():
    # reports/data_quality.json versi lama tidak punya kunci "mixed"
    assert check_trainable({"is_dummy": True}, days=104) == []


# --- 6. golden test pada data yang di-commit --------------------------------

def test_golden_csv_committed_tetap_sama():
    df, q = prepare_data.clean(prepare_data.load_raw(COMMITTED_RAW))
    daily = prepare_data.to_daily(df)
    assert q["rows_clean"] == 1085
    assert len(daily) == 104
    assert int(daily["cups"].sum()) == 1146
    assert int(daily["sales"].sum()) == 19_079_000
    assert str(daily["date"].min().date()) == "2026-08-01" and str(daily["date"].max().date()) == "2026-11-12"
    assert q["is_dummy"] is True and q["mixed"] is False


def test_keluaran_harian_identik_dengan_file_committed(tmp_path: Path):
    p = paths(tmp_path)
    prepare_data.main(raw_path=COMMITTED_RAW, **p)
    baru = p["out_path"].read_text(encoding="utf-8").replace("\r\n", "\n")
    lama = COMMITTED_DAILY.read_text(encoding="utf-8").replace("\r\n", "\n")
    assert baru == lama