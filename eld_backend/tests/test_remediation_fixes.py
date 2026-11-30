from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage, HumanMessage, ToolMessage

from app.llm_section.llm.llm_config import DualLLMProvider
from app.llm_section.llm_main import SUGGESTED_REPLIES_BY_CATEGORY, _extract_text_content
from app.llm_section.nodes.specialist_nodes import _recent_messages
from app.main import app


def test_extract_text_content_handles_strings_and_blocks():
    assert _extract_text_content("Stay safe") == "Stay safe"
    assert _extract_text_content([
        {"type": "thinking", "thinking": "internal"},
        {"type": "text", "text": "Hang up now."},
        " Never share OTP.",
    ]) == "Hang up now. Never share OTP."
    assert _extract_text_content(None) == ""


def test_recent_messages_keeps_tool_call_pairs_intact():
    ai_call = AIMessage(
        content="",
        tool_calls=[{"name": "save_elder_note", "args": {}, "id": "call_1"}],
    )
    tool_res = ToolMessage(content="saved", tool_call_id="call_1")
    msgs = [HumanMessage(content=f"msg {i}") for i in range(10)] + [
        ai_call,
        tool_res,
    ] + [HumanMessage(content=f"tail {i}") for i in range(11)]
    sliced = _recent_messages(msgs, limit=12)
    assert getattr(sliced[0], "type", None) != "tool"
    assert sliced[0] is ai_call
    assert sliced[1] is tool_res

    orphaned = [ToolMessage(content="orphan", tool_call_id="orphan_1"), HumanMessage(content="hi")]
    assert len(_recent_messages(orphaned, limit=12)) == 1
    assert _recent_messages(orphaned, limit=12)[0].content == "hi"


def test_notes_elder_id_isolation_and_due_filter():
    app.state.db = None
    client = TestClient(app)
    past_due = (datetime.now(timezone.utc) - timedelta(minutes=5)).isoformat()
    res_a = client.post(
        "/api/v1/notes",
        json={
            "elder_id": "elder_alpha",
            "title": "Alpha BP pill",
            "content": "Take at 8 AM",
            "category": "medicine",
            "reminder_at": past_due,
            "is_task": True,
        },
    )
    res_b = client.post(
        "/api/v1/notes",
        json={
            "elder_id": "elder_beta",
            "title": "Beta sugar check",
            "content": "Check fasting glucose",
            "category": "doctor",
            "reminder_at": past_due,
            "is_task": True,
        },
    )
    assert res_a.status_code == 201
    assert res_b.status_code == 201

    alpha_notes = client.get("/api/v1/notes?elder_id=elder_alpha").json()
    alpha_due = client.get("/api/v1/notes/due?elder_id=elder_alpha").json()
    assert any(n["title"] == "Alpha BP pill" for n in alpha_notes)
    assert all(n["elder_id"] == "elder_alpha" for n in alpha_notes)
    assert all(n["elder_id"] == "elder_alpha" for n in alpha_due)
    assert not any(n["title"] == "Beta sugar check" for n in alpha_due)


def test_upcoming_only_appointments_filter():
    app.state.db = None
    client = TestClient(app)
    past_iso = (datetime.now(timezone.utc) - timedelta(days=3)).isoformat()
    future_iso = (datetime.now(timezone.utc) + timedelta(days=3)).isoformat()
    client.post(
        "/api/v1/routine/appointments",
        json={
            "elder_id": "elder_appt_filter",
            "doctor_name": "Dr Past",
            "appointment_time": past_iso,
        },
    )
    client.post(
        "/api/v1/routine/appointments",
        json={
            "elder_id": "elder_appt_filter",
            "doctor_name": "Dr Future",
            "appointment_time": future_iso,
        },
    )

    all_appts = client.get("/api/v1/routine/appointments?elder_id=elder_appt_filter").json()
    upcoming = client.get(
        "/api/v1/routine/appointments?elder_id=elder_appt_filter&upcoming_only=true"
    ).json()
    assert {a["doctor_name"] for a in all_appts} >= {"Dr Past", "Dr Future"}
    assert [a["doctor_name"] for a in upcoming] == ["Dr Future"]


def test_localized_alert_preview_and_chat_suggestions():
    app.state.db = None
    client = TestClient(app)
    contact = client.post(
        "/api/v1/contacts",
        json={
            "display_name": "Asha",
            "relationship": "Daughter",
            "contact_value": "+919876500001",
            "consent_status": "granted",
        },
    ).json()

    preview_mr = client.post(
        "/api/v1/alerts/preview",
        json={
            "trusted_contact_id": contact["id"],
            "risk_level": "HIGH",
            "category": "digital_arrest",
            "language": "mr",
        },
    )
    assert preview_mr.status_code == 200
    assert "सुरक्षा इशारा" in preview_mr.json()["message_preview"]

    for lang in ("gu", "hi", "en", "mr", "ta", "bn"):
        assert len(SUGGESTED_REPLIES_BY_CATEGORY["DEFAULT"][lang]) == 3


def test_dual_llm_gemini_candidates_skip_deprecated_model(monkeypatch):
    from app.core.config import Settings

    fake = Settings(
        _env_file=None,
        groq_api_key="gsk-test",
        gemini_api_key="gem-test",
        gemini_model="gemini-2.5-flash",
    )
    monkeypatch.setattr("app.llm_section.llm.llm_config.get_settings", lambda: fake)
    pairs = DualLLMProvider().get_primary_and_fallbacks()
    gemini_pairs = [(name, m) for name, m in pairs if name.startswith("gemini")]
    assert len(gemini_pairs) >= 2
    assert all("2.5-flash" not in str(getattr(m, "model", "")) for _, m in gemini_pairs)


def test_docker_effective_mongodb_uri_guards_loopback():
    from app.core.config import Settings

    in_docker = Settings(
        _env_file=None,
        mongodb_uri="mongodb://127.0.0.1:27017",
        mongodb_default_uri="mongodb://mongodb:27017",
    )
    assert in_docker.effective_mongodb_uri == "mongodb://mongodb:27017"

    atlas = Settings(
        _env_file=None,
        mongodb_uri="mongodb://atlas:27017",
        mongodb_default_uri="mongodb://mongodb:27017",
    )
    assert atlas.effective_mongodb_uri == "mongodb://atlas:27017"


def test_voice_call_mode_prompt_helper_and_schema():
    from app.llm_section.nodes.specialist_nodes import _apply_call_style
    from app.llm_section.prompts.spoken_style import CALL_MODE_STYLE
    from app.schemas.chat import StreamChatRequest

    default_req = StreamChatRequest(user_message="Hello")
    assert default_req.voice_call_mode is False

    call_req = StreamChatRequest(user_message="Hello", voice_call_mode=True)
    assert call_req.voice_call_mode is True

    base_prompt = "Base instructions"
    assert _apply_call_style(base_prompt, {}) == base_prompt
    styled = _apply_call_style(base_prompt, {"voice_call_mode": True})
    assert CALL_MODE_STYLE in styled
    assert styled.startswith(base_prompt)


def test_zero_key_startup_health_and_unconfigured_transcribe(monkeypatch):
    from app.core.config import Settings
    from app.services import transcription

    zero_key_settings = Settings(
        _env_file=None,
        groq_api_key="",
        gemini_api_key="",
        deepgram_api_key="",
    )
    monkeypatch.setattr("app.llm_section.llm.llm_config.get_settings", lambda: zero_key_settings)
    monkeypatch.setattr("app.api.health.get_settings", lambda: zero_key_settings)
    monkeypatch.setattr(transcription, "get_settings", lambda: zero_key_settings)

    assert DualLLMProvider().get_primary_and_fallbacks() == []

    client = TestClient(app)
    health_res = client.get("/api/v1/health")
    assert health_res.status_code == 200
    health_data = health_res.json()
    assert health_data["demo_mode"] is True
    assert health_data["providers"]["groq_configured"] is False
    assert health_data["providers"]["gemini_configured"] is False
    assert health_data["providers"]["deepgram_configured"] is False

    voice_res = client.post(
        "/api/v1/voice/transcribe",
        files={"audio": ("turn.webm", b"audio", "audio/webm")},
        data={"language_hint": "en"},
    )
    assert voice_res.status_code == 503
    assert "key is not set" in voice_res.json()["detail"].lower()
