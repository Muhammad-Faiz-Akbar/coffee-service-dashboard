"""Paket ML ringan untuk serving (numpy saja, tanpa scikit-learn)."""

from .registry import TextClassifier, available, load

__all__ = ["TextClassifier", "available", "load"]
