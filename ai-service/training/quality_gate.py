"""Gerbang kualitas data: boleh atau tidak data ini dipakai untuk training.

Kenapa dipisah dari `training/train_forecast.py`: modul itu mengimpor
scikit-learn dan xgboost, sehingga gerbangnya lambat diuji dan tidak bisa
dipakai di skrip ringan. Modul ini nol dependency — hanya membaca dict dari
`reports/data_quality.json`.

Gerbang yang ditegakkan:
  1. **Data campuran** — satu file berisi transaksi dummy (hasil seed) DAN
     transaksi riil. Deret waktu hasilnya tidak bisa dipakai: model akan
     belajar pola simulasi lalu diklaim memakai data asli.
  2. **Riwayat terlalu pendek** — 28 hari untuk fitur + 21 hari uji + 14 hari
     cadangan, jadi minimal 63 hari.

Data dummy murni TIDAK diblokir (pipeline tetap bisa dijalankan dan
dibandingkan); ia hanya diberi label peringatan, sama seperti sebelumnya.
"""

from __future__ import annotations

# 63 = app/features.MIN_HISTORY (28) + TEST_DAYS train_forecast (21) + 14 hari cadangan.
# Jaga agar tetap sama bila salah satu komponen diubah.
MIN_TRAIN_DAYS = 63


def check_trainable(quality: dict, days: int) -> list[str]:
    """Kembalikan daftar alasan training harus dibatalkan (kosong = boleh jalan).

    `quality` = isi `reports/data_quality.json`; laporan lama belum punya kunci
    `mixed`, jadi dibaca dengan default False (kompatibel ke belakang).
    """
    blockers: list[str] = []

    if quality.get("mixed"):
        dummy = quality.get("dummy_rows", "?")
        real = quality.get("real_rows", "?")
        blockers.append(
            f"Data MENCAMPUR transaksi dummy ({dummy} baris) dan riil ({real} baris) dalam satu file. "
            "Pisahkan atau ekspor ulang hanya data riil sebelum training."
        )

    if days < MIN_TRAIN_DAYS:
        blockers.append(
            f"Riwayat terlalu pendek: {days} hari, minimal {MIN_TRAIN_DAYS} hari "
            "(28 hari fitur + 21 hari uji + 14 hari cadangan)."
        )

    return blockers