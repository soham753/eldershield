"""Multi-agent LangGraph ChatGraphBuilder and TitleGraphBuilder (Voicera pattern, no RAG)."""

import json
from datetime import datetime
from langchain_core.messages import ToolMessage
from langgraph.graph import END, START, StateGraph
from app.llm_section.llm.llm_config import DualLLMProvider
from app.llm_section.nodes.router_node import RouterNode
from app.llm_section.nodes.specialist_nodes import (
    CompanionNode,
    EducationNode,
    EmergencyFamilyNode,
    HealthRoutineNode,
    MessageSimplifierNode,
    ScamAuditNode,
    TitleNode,
)
from app.llm_section.state.state import AgentState
from app.llm_section.tools.safety_tools import ALL_AGENT_TOOLS
from app.repositories.notes import NotesRepository
from app.repositories.appointments import AppointmentsRepository
from app.repositories.medicines import MedicinesRepository
from app.repositories.checkins import CheckInsRepository
from app.schemas.routine import DoctorAppointmentCreate, MedicineIntakeCreate
from app.schemas.checkin import WellnessCheckInCreate

_TOOLS_BY_NAME = {t.name: t for t in ALL_AGENT_TOOLS}


async def _run_tools_node(state: AgentState) -> dict:
    last_message = state["messages"][-1]
    tool_calls = getattr(last_message, "tool_calls", None) or []
    results: list[ToolMessage] = []
    for tc in tool_calls:
        name = tc.get("name", "")
        args = tc.get("args") or {}
        call_id = tc.get("id") or name
        tool_fn = _TOOLS_BY_NAME.get(name)
        if tool_fn is None:
            output = f"Unknown tool: {name}"
        else:
            try:
                if name in {"save_elder_note", "schedule_task", "list_elder_notes", "log_medicine_taken", "get_medicine_schedule", "schedule_doctor_appointment", "log_wellness_checkin"} and state.get("db") is None:
                    raise RuntimeError("MongoDB storage is unavailable; no data was saved.")
                if name in ("save_elder_note", "schedule_task"):
                    raw_time = args.get("due_at" if name == "schedule_task" else "reminder_at")
                    reminder = datetime.fromisoformat(raw_time.replace("Z", "+00:00")) if raw_time else None
                    if name == "schedule_task" and not reminder:
                        raise ValueError("A date and time are required")
                    if reminder and reminder.utcoffset() is None:
                        raise ValueError("Date and time must include a timezone offset")
                    title = str(args.get("title", "")).strip()
                    if not title:
                        raise ValueError("A title is required")
                    note = await NotesRepository(state.get("db")).create_note(
                        title=title[:150], content=str(args.get("content") or args.get("details") or title)[:2000],
                        category=args.get("category", "reminder"), source="voice_assistant",
                        reminder_at=reminder, is_task=name == "schedule_task",
                    )
                    message = "Saved temporarily; this note will be lost when the backend restarts." if note.is_temporary else "Saved."
                    res = {"status": "success", "note_id": note.note_id, "reminder_at": reminder.isoformat() if reminder else None, "message": message + " Reminders are shown in the app while it is open; no background notification is guaranteed."}
                elif name == "list_elder_notes":
                    notes = await NotesRepository(state.get("db")).list_notes()
                    res = {"status": "success", "notes": [n.model_dump(mode="json") for n in notes]}
                elif name == "log_medicine_taken":
                    record = await MedicinesRepository(state.get("db")).log_intake(MedicineIntakeCreate(medicine_name=args.get("medicine_name", ""), slot=args.get("slot", "morning"), notes=args.get("notes") or None))
                    res = {"status": "success", "record": record.model_dump(mode="json")}
                elif name == "get_medicine_schedule":
                    routine = await MedicinesRepository(state.get("db")).get_daily_routine(timezone_name=state.get("user_timezone") or "UTC")
                    res = {"status": "success", "routine": routine.model_dump(mode="json")}
                elif name == "schedule_doctor_appointment":
                    appointment_time = datetime.fromisoformat(str(args.get("appointment_time", "")).replace("Z", "+00:00"))
                    if appointment_time.utcoffset() is None:
                        raise ValueError("Appointment time must include a timezone offset")
                    record = await AppointmentsRepository(state.get("db")).create_appointment(DoctorAppointmentCreate(doctor_name=args.get("doctor_name", ""), appointment_time=appointment_time, specialty=args.get("specialty"), clinic_or_hospital=args.get("hospital"), notes=args.get("notes")))
                    res = {"status": "success", "appointment": record.model_dump(mode="json"), "message": "Appointment recorded in ElderShield; not booked with the clinic."}
                elif name == "log_wellness_checkin":
                    record = await CheckInsRepository(state.get("db")).log_checkin(WellnessCheckInCreate(mood=args.get("mood", "calm"), reported_physical=args.get("feeling", "good"), alert_family_if_missed=False))
                    res = {"status": "success", "checkin": record.model_dump(mode="json"), "message": "Check-in recorded; no family notification sent."}
                else:
                    res = await tool_fn.ainvoke(args)
                output = json.dumps(res, ensure_ascii=False) if isinstance(res, (dict, list)) else str(res)
            except Exception as exc:
                output = f"Tool error: {exc}"
        results.append(ToolMessage(content=output, tool_call_id=call_id, name=name))
    return {"messages": results}


def _route_from_router(state: AgentState) -> str:
    return state.get("active_node") or "companion_node"


def _route_after_specialist(state: AgentState) -> str:
    last_message = state["messages"][-1]
    tool_calls = getattr(last_message, "tool_calls", None)
    if tool_calls:
        return "tools"
    return END


def _route_back_after_tools(state: AgentState) -> str:
    for message in reversed(state["messages"]):
        calls = getattr(message, "tool_calls", None)
        if calls:
            targets = {"transfer_to_scam_audit": "scam_audit_node", "transfer_to_emergency_family": "emergency_family_node", "transfer_to_education": "education_node"}
            for call in calls:
                if call.get("name") in targets:
                    return targets[call["name"]]
            break
    return state.get("active_node") or "companion_node"


class ChatGraphBuilder:
    def __init__(self, provider: DualLLMProvider):
        self.provider = provider
        self.workflow = StateGraph(AgentState)

        self.workflow.add_node("router_node", RouterNode(provider).run)
        self.workflow.add_node("companion_node", CompanionNode(provider).run)
        self.workflow.add_node("scam_audit_node", ScamAuditNode(provider).run)
        self.workflow.add_node("emergency_family_node", EmergencyFamilyNode(provider).run)
        self.workflow.add_node("education_node", EducationNode(provider).run)
        self.workflow.add_node("health_routine_node", HealthRoutineNode(provider).run)
        self.workflow.add_node("message_simplifier_node", MessageSimplifierNode(provider).run)
        self.workflow.add_node("tools", _run_tools_node)

        self.workflow.add_edge(START, "router_node")
        self.workflow.add_conditional_edges(
            "router_node",
            _route_from_router,
            {
                "companion_node": "companion_node",
                "scam_audit_node": "scam_audit_node",
                "emergency_family_node": "emergency_family_node",
                "education_node": "education_node",
                "health_routine_node": "health_routine_node",
                "message_simplifier_node": "message_simplifier_node",
            },
        )

        specialist_routes = {
            "scam_audit_node": "scam_audit_node",
            "emergency_family_node": "emergency_family_node",
            "education_node": "education_node",
            "health_routine_node": "health_routine_node",
            "message_simplifier_node": "message_simplifier_node",
            "tools": "tools",
            END: END,
        }
        for node_name in (
            "companion_node",
            "scam_audit_node",
            "emergency_family_node",
            "education_node",
            "health_routine_node",
            "message_simplifier_node",
        ):
            self.workflow.add_conditional_edges(node_name, _route_after_specialist, specialist_routes)

        self.workflow.add_conditional_edges(
            "tools",
            _route_back_after_tools,
            {
                "companion_node": "companion_node",
                "scam_audit_node": "scam_audit_node",
                "emergency_family_node": "emergency_family_node",
                "education_node": "education_node",
                "health_routine_node": "health_routine_node",
                "message_simplifier_node": "message_simplifier_node",
            },
        )


class TitleGraphBuilder:
    def __init__(self, provider: DualLLMProvider):
        self.workflow = StateGraph(AgentState)
        self.workflow.add_node("title_creation", TitleNode(provider).run)
        self.workflow.add_edge(START, "title_creation")
        self.workflow.add_edge("title_creation", END)
