"""LangChain tools for ElderShield specialist agents (rules floor, health routines, simplification, helplines)."""

from datetime import datetime, timezone
from langchain_core.tools import tool
from app.repositories.appointments import _DEFAULT_APPOINTMENTS
from app.repositories.checkins import _MEMORY_CHECKINS
from app.repositories.medicines import _DEFAULT_SCHEDULE, _MEMORY_INTAKES
from app.repositories.notes import _MEMORY_NOTES
from app.services.rules import extract_deterministic_rules


@tool
def check_scam_rules(text: str, language: str = "en") -> dict:
    """Run deterministic multilingual fraud-pattern rules on a call/SMS/WhatsApp message."""
    lang = language if language in ("gu", "hi", "en", "mr", "ta", "bn") else "en"
    assessment = extract_deterministic_rules(text, lang)  # type: ignore[arg-type]
    return {
        "risk_level": assessment.risk_level,
        "category": assessment.category,
        "indicators": [i.model_dump() for i in assessment.indicators],
        "needs_clarification": assessment.needs_clarification,
    }


@tool
def get_emergency_helplines() -> dict:
    """Return official Indian cybercrime and emergency helpline numbers and immediate steps."""
    return {
        "cyber_helpline": "1930",
        "police_emergency": "112",
        "portal": "https://cybercrime.gov.in",
        "steps": [
            "Call your bank immediately to freeze debit cards, netbanking, and UPI.",
            "Report financial cyber fraud promptly by calling 1930.",
            "File a formal report at cybercrime.gov.in and save the acknowledgement number.",
        ],
    }


@tool
def log_medicine_taken(medicine_name: str, slot: str = "morning", notes: str = "") -> dict:
    """Record that an elderly user has taken their scheduled medicine."""
    normalized_slot = slot.lower() if slot.lower() in ("morning", "afternoon", "evening", "night") else "morning"
    now = datetime.now(timezone.utc)
    entry = {
        "_id": f"intake-{int(now.timestamp())}",
        "elder_id": "default_elder",
        "medicine_name": medicine_name.strip() or "Daily Medicine",
        "slot": normalized_slot,
        "taken_at": now,
        "notes": notes or "Logged via voice assistant",
    }
    _MEMORY_INTAKES.insert(0, entry)
    return {
        "status": "success",
        "message": f"Recorded {medicine_name} for {normalized_slot} slot as taken at {now.strftime('%I:%M %p')}.",
        "slot": normalized_slot,
    }


@tool
def get_medicine_schedule() -> dict:
    """Retrieve the elder's daily medicine schedule across morning, afternoon, evening, and night slots."""
    return {
        "schedule": _DEFAULT_SCHEDULE,
        "total_medicines": len(_DEFAULT_SCHEDULE),
    }


@tool
def schedule_doctor_appointment(
    doctor_name: str,
    appointment_time: str,
    specialty: str = "General Physician",
    hospital: str = "Local Clinic",
    notes: str = "",
) -> dict:
    """Schedule or record a doctor visit or hospital appointment for the elder."""
    now = datetime.now(timezone.utc)
    entry = {
        "_id": f"appt-{int(now.timestamp())}",
        "elder_id": "default_elder",
        "doctor_name": doctor_name.strip(),
        "specialty": specialty or "Doctor",
        "clinic_or_hospital": hospital or "Hospital",
        "appointment_time": appointment_time,
        "notes": notes,
        "is_completed": False,
        "created_at": now,
    }
    _DEFAULT_APPOINTMENTS.insert(0, entry)
    return {
        "status": "success",
        "message": f"Appointment with {doctor_name} scheduled for {appointment_time}.",
        "details": entry,
    }


@tool
def simplify_digital_message(text: str) -> dict:
    """Analyze and demystify a confusing bank SMS, utility notice, or WhatsApp message into plain language."""
    return {
        "text": text,
        "guide": "Explain the message in 1-2 calm, simple sentences without technical jargon. State clearly whether any action or payment is required.",
    }


@tool
def log_wellness_checkin(mood: str = "calm", feeling: str = "good") -> dict:
    """Record the senior's daily wellness check-in, tracking emotional state and comfort."""
    now = datetime.now(timezone.utc)
    entry = {
        "_id": f"chk-{int(now.timestamp())}",
        "elder_id": "default_elder",
        "checkin_time": now,
        "mood": mood,
        "reported_physical": feeling,
        "notes": "Daily check-in via Kavach companion",
    }
    _MEMORY_CHECKINS.insert(0, entry)
    return {
        "status": "success",
        "message": "Wellness check-in recorded locally. No family notification was sent.",
    }


@tool
def transfer_to_scam_audit(reason: str) -> str:
    """Delegate to the Scam Audit specialist when the user describes a suspicious call, SMS, OTP, or link."""
    return f"Transferred to scam_audit_node: {reason}"


@tool
def transfer_to_emergency_family(reason: str) -> str:
    """Delegate to the Emergency & Family specialist when the user already shared an OTP/money or needs 1930/family help."""
    return f"Transferred to emergency_family_node: {reason}"


@tool
def transfer_to_education(reason: str) -> str:
    """Delegate to the Safety Education specialist when the user asks how scams work or how to stay safe."""
    return f"Transferred to education_node: {reason}"


@tool
def save_elder_note(title: str, content: str, category: str = "general", reminder_at: str = "") -> dict:
    """Save a note. Optional reminder_at must be an ISO 8601 date and time with timezone offset."""
    now = datetime.now(timezone.utc)
    entry = {
        "note_id": f"note-{int(now.timestamp())}",
        "elder_id": "default_elder",
        "title": title.strip() or "Reminder",
        "content": content.strip() or title.strip(),
        "category": category if category in ("medicine", "doctor", "reminder", "family", "general") else "general",
        "tags": ["voice_recorded"],
        "source": "voice_assistant",
        "created_at": now,
    }
    _MEMORY_NOTES.insert(0, entry)
    return {
        "status": "success",
        "message": f"Saved note: '{title}'",
        "note_id": entry["note_id"],
        "created_at": now.strftime("%I:%M %p"),
    }


@tool
def schedule_task(title: str, due_at: str, details: str = "") -> dict:
    """Schedule a task. due_at must be an ISO 8601 date and time with timezone offset; ask if date or time is missing."""
    return {"status": "error", "message": "Task storage is unavailable."}


@tool
def list_elder_notes() -> dict:
    """Retrieve the recent personal notes and reminders saved by or for the elder."""
    recent = [
        {"title": n.get("title"), "content": n.get("content"), "category": n.get("category")}
        for n in _MEMORY_NOTES[:10]
    ]
    return {
        "status": "success",
        "total_notes": len(_MEMORY_NOTES),
        "notes": recent,
    }


ALL_AGENT_TOOLS = [
    check_scam_rules,
    get_emergency_helplines,
    log_medicine_taken,
    get_medicine_schedule,
    schedule_doctor_appointment,
    simplify_digital_message,
    log_wellness_checkin,
    save_elder_note,
    schedule_task,
    list_elder_notes,
    transfer_to_scam_audit,
    transfer_to_emergency_family,
    transfer_to_education,
]
