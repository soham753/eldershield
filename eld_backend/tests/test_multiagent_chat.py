"""Tests for Voicera-style multi-agent LangGraph routing, chat sessions, and SSE streaming."""

from fastapi.testclient import TestClient
from app.main import app
from app.llm_section.nodes.router_node import _heuristic_route

client = TestClient(app)


def test_router_heuristics():
    assert _heuristic_route("hi", "en") == "companion_node"
    assert _heuristic_route("CBI officer video call digital arrest demanding 1 lakh", "en") == "scam_audit_node"
    assert _heuristic_route("I already shared my OTP and lost money", "en") == "emergency_family_node"
    assert _heuristic_route("What is a digital arrest scam?", "en") == "education_node"


def test_chat_session_crud():
    create_res = client.post("/api/v1/chat/sessions", json={"title": "Test Chat", "language": "en"})
    assert create_res.status_code == 201
    chat_id = create_res.json()["chat_id"]

    list_res = client.get("/api/v1/chat/sessions")
    assert list_res.status_code == 200
    assert any(s["chat_id"] == chat_id for s in list_res.json())

    rename_res = client.patch(f"/api/v1/chat/sessions/{chat_id}", json={"title": "Renamed Check"})
    assert rename_res.status_code == 200
    assert rename_res.json()["title"] == "Renamed Check"

    del_res = client.delete(f"/api/v1/chat/sessions/{chat_id}")
    assert del_res.status_code == 200


def test_chat_stream_endpoint():
    res = client.post(
        "/api/v1/chat/stream",
        json={
            "user_message": "Bank called asking for my OTP immediately",
            "language_hint": "en",
            "chat_name": "OTP Check",
        },
    )
    assert res.status_code == 200
    assert "|META|:" in res.text
    assert '"risk_level": "HIGH"' in res.text


def test_chat_stream_respects_no_history():
    res = client.post(
        "/api/v1/chat/stream",
        json={"user_message": "hello", "language_hint": "en", "save_history": False},
    )
    assert res.status_code == 200
    chat_id = res.headers["x-chat-id"]
    assert client.get(f"/api/v1/chat/sessions/{chat_id}/messages").json() == []
    assert not any(s["chat_id"] == chat_id for s in client.get("/api/v1/chat/sessions").json())
