from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.rules import extract_deterministic_rules


@pytest.mark.parametrize("language", ["gu", "hi", "en", "mr", "ta", "bn"])
def test_analysis_accepts_all_languages_without_providers(monkeypatch, language):
    async def no_models(*args, **kwargs):
        return None, []

    monkeypatch.setattr("app.graph.nodes.analyze_with_dual_llm", no_models)
    response = TestClient(app).post(
        "/api/v1/analyze/text",
        json={"text": "A caller asked for my OTP", "language_hint": language, "save_history": False},
    )
    assert response.status_code == 200
    assert response.json()["language"] == language
    assert response.json()["risk_level"] == "HIGH"


@pytest.mark.parametrize("text,language", [("माझा ओटीपी मागितला", "mr"), ("எனது ஓடிபி கேட்டார்", "ta"), ("আমার ওটিপি চেয়েছে", "bn")])
def test_local_script_otp_rules(text, language):
    assert extract_deterministic_rules(text, language).risk_level == "HIGH"


def test_contact_call_number_and_appointment_phone():
    client = TestClient(app)
    contact = client.post("/api/v1/contacts", json={"display_name": "Family", "contact_value": "+919876543210"}).json()
    assert contact["contact_value"] == "+919876543210"
    response = client.post("/api/v1/routine/appointments", json={"elder_id": "regression", "doctor_name": "Doctor", "appointment_time": datetime.now(timezone.utc).isoformat(), "phone": "+919876543210"})
    assert response.status_code == 201
    assert client.get("/api/v1/routine/appointments?elder_id=regression").json()[0]["phone"] == "+919876543210"


def test_medicine_intakes_are_isolated():
    client = TestClient(app)
    client.post("/api/v1/routine/medicine", json={"elder_id": "regression-a", "medicine_name": "Test", "slot": "morning"})
    slots = client.get("/api/v1/routine?elder_id=regression-b").json()["slots"]
    assert not any(slot["is_taken"] for slot in slots)
