"""API integration tests using FastAPI TestClient (works without MongoDB or Groq keys)."""

from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


def test_health_endpoint_zero_keys():
    resp = client.get("/api/v1/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "ok"
    assert "demo_mode" in data


def test_analyze_text_digital_arrest_and_history():
    resp = client.post(
        "/api/v1/analyze/text",
        json={
            "text": "Someone called from police saying my Aadhaar is in a crime and I must transfer money immediately.",
            "language_hint": "en",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["risk_level"] == "HIGH"
    assert data["history_id"] is not None

    hist = client.get("/api/v1/history")
    assert hist.status_code == 200
    assert hist.json()["total"] >= 1


def test_voice_turn_graceful_handling(monkeypatch):
    from app.services.transcription import TranscriptionResult

    async def unavailable(*args, **kwargs):
        return TranscriptionResult(transcript="", language="gu", provider="unconfigured")

    monkeypatch.setattr("app.api.voice.transcribe_audio_turn", unavailable)
    resp = client.post(
        "/api/v1/voice/turn",
        data={"language_hint": "gu"},
        files={"audio": ("test.webm", b"RIFF0000WAVEfmt ", "audio/webm")},
    )
    assert resp.status_code == 503
    assert "transcription is unavailable" in resp.json()["detail"].lower()


def test_contacts_and_alert_preview_consent():
    create_resp = client.post(
        "/api/v1/contacts",
        json={
            "display_name": "Family Member",
            "relationship": "Child",
            "contact_value": "+919825099999",
            "consent_status": "granted",
        },
    )
    assert create_resp.status_code in (200, 201)
    contact_id = create_resp.json()["id"]

    contacts_resp = client.get("/api/v1/contacts")
    assert contacts_resp.status_code == 200
    contacts = contacts_resp.json()
    assert len(contacts) >= 1

    preview_resp = client.post(
        "/api/v1/alerts/preview",
        json={
            "trusted_contact_id": contact_id,
            "risk_level": "HIGH",
            "category": "DIGITAL_ARREST",
            "language": "gu",
        },
    )
    assert preview_resp.status_code == 200
    pdata = preview_resp.json()
    assert pdata["requires_confirmation"] is True
    assert pdata["delivery_status"] == "preview_only"


def test_voice_speak_endpoint_contract():
    resp = client.post(
        "/api/v1/voice/speak",
        json={"text": "Namaste, ElderShield is ready.", "language": "en"},
    )
    # Returns 200 with audio/wav when network/Gemini available, or 503 when offline
    assert resp.status_code in (200, 503)
    if resp.status_code == 200:
        assert resp.headers["content-type"] == "audio/wav"
        assert resp.content.startswith(b"RIFF")
