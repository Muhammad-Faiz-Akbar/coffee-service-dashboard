"""Tes fitur Gen AI: intent terlatih, RAG, sentimen, dan guardrail."""

import os

os.environ["GEMINI_API_KEY"] = ""  # tanpa panggilan jaringan; fallback template dipakai

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.main import app  # noqa: E402

client = TestClient(app)

MENU_CONTEXT = {
    "today": {"date": "2026-12-04", "totals": {"sales": 54000, "transactions": 3, "cups": 3, "expense": 0}},
    "this_month": {"totals": {"income": 1669000, "expense": 1763333, "net": -94333}, "top_products": [], "expense_by_category": []},
    "menu": [
        {"name": "Ice Sanger Cees", "price": 18000, "category": "Kopi"},
        {"name": "Aren Latte", "price": 21000, "category": "Kopi"},
        {"name": "Lemon Tea", "price": 17000, "category": "Non-Kopi"},
    ],
}


# ---------- model terlatih ----------
def test_model_intent_tersedia_dan_punya_metrik():
    body = client.get("/models").json()
    assert body["intent"]["available"] is True
    assert body["intent"]["type"] == "tfidf-logreg"
    assert body["intent"]["metrics"]["macro_f1"] > 0.85
    assert len(body["intent"]["labels"]) >= 4


def test_model_sentimen_tersedia_dan_punya_metrik():
    body = client.get("/models").json()
    assert body["sentiment"]["available"] is True
    assert body["sentiment"]["metrics"]["macro_f1"] > 0.85
    assert set(body["sentiment"]["labels"]) == {"positif", "negatif"}


# ---------- sentimen ----------
@pytest.mark.parametrize(
    "text,expected",
    [
        ("kopinya enak banget, pelayanan cepat dan ramah", "positif"),
        ("pelayanan lambat sekali, saya kecewa", "negatif"),
        ("minumannya basi dan kemasannya bocor", "negatif"),
        ("tempatnya bersih, harga terjangkau, saya suka", "positif"),
    ],
)
def test_analyze_sentiment(text, expected):
    body = client.post("/analyze-sentiment", json={"text": text}).json()
    assert body["label"] == expected
    assert 0.0 <= body["confidence"] <= 1.0
    assert body["is_fallback"] is False


def test_sentiment_probabilitas_dua_kelas():
    body = client.post("/analyze-sentiment", json={"text": "kopinya enak tapi pelayanannya lama"}).json()
    assert set(body["probabilities"]) == {"positif", "negatif"}
    assert abs(sum(body["probabilities"].values()) - 1.0) < 1e-3


def test_sentiment_validasi_input_kosong():
    assert client.post("/analyze-sentiment", json={"text": ""}).status_code == 422


# ---------- RAG ----------
def test_kb_stats_terisi():
    body = client.get("/kb/stats").json()
    assert body["available"] is True
    assert body["chunks"] >= 20
    assert body["dim"] > 0


@pytest.mark.parametrize(
    "query,expected_id",
    [
        ("berapa harga es sanger cees", "menu-kopi"),
        ("berapa cup minimal supaya balik modal", "bep"),
        ("cara membatalkan transaksi yang salah", "void-transaksi"),
        ("akun instagram coffee service", "kontak"),
    ],
)
def test_rag_search_menemukan_chunk_relevan(query, expected_id):
    body = client.post("/rag/search", json={"query": query, "top_k": 3}).json()
    assert body["results"], "hasil retrieval kosong"
    assert body["results"][0]["id"] == expected_id


def test_rag_search_top_k_dihormati():
    body = client.post("/rag/search", json={"query": "menu kopi", "top_k": 2}).json()
    assert len(body["results"]) == 2
    # skor menurun
    scores = [r["score"] for r in body["results"]]
    assert scores == sorted(scores, reverse=True)


def test_rag_top_k_di_luar_batas_ditolak():
    assert client.post("/rag/search", json={"query": "menu", "top_k": 99}).status_code == 422


# ---------- chat + RAG ----------
def test_chat_mengembalikan_sumber_pengetahuan():
    body = client.post("/chat", json={"message": "Apa itu HPP?", "context": MENU_CONTEXT}).json()
    assert body["sources"], "chat harus menyertakan sumber RAG"
    assert any(s["id"] == "definisi-hpp" for s in body["sources"][:2])


def test_chat_menjawab_harga_menu_dari_konteks():
    body = client.post("/chat", json={"message": "Harga aren latte berapa?", "context": MENU_CONTEXT}).json()
    assert body["intent"] == "tanya_produk"
    assert "Rp21.000" in body["reply"]


def test_chat_keluhan_membawa_sentimen_negatif():
    body = client.post("/chat", json={"message": "Pelayanan lambat sekali, saya kecewa", "context": {}}).json()
    assert body["intent"] == "keluhan"
    assert body["escalate"] is True
    assert body["sentiment"]["label"] == "negatif"


def test_chat_di_luar_konteks_tidak_memanggil_rag():
    body = client.post("/chat", json={"message": "Siapa presiden Indonesia sekarang?", "context": {}}).json()
    assert body["intent"] == "di_luar_konteks"
    assert body["sources"] == []
    assert body["model"] == "guardrail"


def test_health_menampilkan_status_model_dan_rag():
    body = client.get("/").json()
    assert body["status"] == "ok"
    assert body["models"]["intent"] is True
    assert body["models"]["sentiment"] is True
    assert body["rag"]["available"] is True
