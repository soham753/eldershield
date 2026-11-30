"""LangChain tools for ElderShield specialist agents (rules floor, health routines, simplification, helplines)."""

from langchain_core.tools import tool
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
    return {"status": "error", "message": "This tool requires the MongoDB-backed assistant workflow."}


@tool
def get_medicine_schedule() -> dict:
    """Retrieve the elder's daily medicine schedule across morning, afternoon, evening, and night slots."""
    return {"status": "error", "message": "This tool requires the MongoDB-backed assistant workflow."}


@tool
def schedule_doctor_appointment(
    doctor_name: str,
    appointment_time: str,
    specialty: str = "General Physician",
    hospital: str = "Local Clinic",
    notes: str = "",
) -> dict:
    """Schedule or record a doctor visit or hospital appointment for the elder."""
    return {"status": "error", "message": "This tool requires the MongoDB-backed assistant workflow."}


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
    return {"status": "error", "message": "This tool requires the MongoDB-backed assistant workflow."}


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
    return {"status": "error", "message": "This tool requires the MongoDB-backed assistant workflow."}


@tool
def schedule_task(title: str, due_at: str, details: str = "") -> dict:
    """Schedule a task. due_at must be an ISO 8601 date and time with timezone offset; ask if date or time is missing."""
    return {"status": "error", "message": "Task storage is unavailable."}


@tool
def list_elder_notes() -> dict:
    """Retrieve the recent personal notes and reminders saved by or for the elder."""
    return {"status": "error", "message": "This tool requires the MongoDB-backed assistant workflow."}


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
