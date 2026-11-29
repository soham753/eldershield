import pytest
from datetime import datetime, timezone, timedelta
from fastapi.testclient import TestClient
from app.main import app
from app.llm_section.nodes.router_node import _heuristic_route

client = TestClient(app)


def test_heuristic_routing_health_and_simplifier():
    assert _heuristic_route("Maine subah ki BP dawai le li", "hi") == "health_routine_node"
    assert _heuristic_route("દવા લઈ લીધી છે", "gu") == "health_routine_node"
    assert _heuristic_route("I need to see Dr. Joshi for appointment", "en") == "health_routine_node"
    assert _heuristic_route("What does this bank message mean? Explain message please", "en") == "message_simplifier_node"
    assert _heuristic_route("આ બેંક મેસેજ સમજાવો", "gu") == "message_simplifier_node"
    assert _heuristic_route("police video call arrest CBI money transfer", "en") == "scam_audit_node"
    assert _heuristic_route("I already shared OTP and lost money", "en") == "emergency_family_node"


def test_daily_routine_flow():
    # 1. Fetch routine
    res = client.get("/api/v1/routine?elder_id=test_elder")
    assert res.status_code == 200
    data = res.json()
    assert "slots" in data
    assert "adherence_percentage" in data
    assert len(data["slots"]) >= 4

    # 2. Log intake for morning medicine
    log_res = client.post(
        "/api/v1/routine/medicine",
        json={
            "elder_id": "test_elder",
            "medicine_name": "Blood Pressure (Amlodipine)",
            "slot": "morning",
            "notes": "Taken with water",
        },
    )
    assert log_res.status_code == 201
    log_data = log_res.json()
    assert log_data["medicine_name"] == "Blood Pressure (Amlodipine)"
    assert log_data["slot"] == "morning"

    # 3. Verify updated routine shows slot marked as taken
    res2 = client.get("/api/v1/routine?elder_id=test_elder")
    assert res2.status_code == 200
    data2 = res2.json()
    morning_slot = next(s for s in data2["slots"] if s["slot"] == "morning")
    assert morning_slot["is_taken"] is True


def test_appointments_flow():
    appt_time = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    create_res = client.post(
        "/api/v1/routine/appointments",
        json={
            "elder_id": "test_elder",
            "doctor_name": "Dr. R. K. Joshi",
            "specialty": "Cardiologist",
            "appointment_time": appt_time,
            "clinic_or_hospital": "Civil Hospital, Ahmedabad",
            "phone": "+91 98765 00000",
        },
    )
    assert create_res.status_code == 201
    appt = create_res.json()
    assert appt["doctor_name"] == "Dr. R. K. Joshi"

    list_res = client.get("/api/v1/routine/appointments?elder_id=test_elder")
    assert list_res.status_code == 200
    items = list_res.json()
    assert any(a["doctor_name"] == "Dr. R. K. Joshi" for a in items)


def test_wellness_checkin_flow():
    # 1. Check status
    st_res = client.get("/api/v1/checkin/status?elder_id=test_elder")
    assert st_res.status_code == 200
    status_data = st_res.json()
    assert "checked_in_today" in status_data

    # 2. Log check-in
    post_res = client.post(
        "/api/v1/checkin",
        json={
            "elder_id": "test_elder",
            "mood": "happy",
            "reported_physical": "Feeling energized after morning walk",
            "slept_well": True,
            "medicines_taken_summary": "Morning BP medicine taken",
            "alert_family_if_missed": True,
        },
    )
    assert post_res.status_code == 201
    rec = post_res.json()
    assert rec["mood"] == "happy"
    assert rec["alert_family_if_missed"] is True

    # 3. Verify status updated
    st_res2 = client.get("/api/v1/checkin/status?elder_id=test_elder")
    assert st_res2.status_code == 200
    assert st_res2.json()["checked_in_today"] is True
