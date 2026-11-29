"""Compiled LangGraph StateGraph for ElderShield scam detection."""

from langgraph.graph import END, START, StateGraph
from app.graph.nodes import (
    analyze_scam,
    classify_intent,
    extract_indicators,
    generate_guidance,
    validate_risk,
)
from app.graph.state import ScamState
from app.schemas.analysis import LanguageCode


def build_scam_graph():
    builder = StateGraph(ScamState)
    builder.add_node("classify_intent", classify_intent)
    builder.add_node("extract_indicators", extract_indicators)
    builder.add_node("analyze_scam", analyze_scam)
    builder.add_node("validate_risk", validate_risk)
    builder.add_node("generate_guidance", generate_guidance)

    builder.add_edge(START, "classify_intent")
    builder.add_edge("classify_intent", "extract_indicators")
    builder.add_edge("extract_indicators", "analyze_scam")
    builder.add_edge("analyze_scam", "validate_risk")
    builder.add_edge("validate_risk", "generate_guidance")
    builder.add_edge("generate_guidance", END)
    return builder.compile()


scam_workflow = build_scam_graph()


async def run_scam_analysis(
    text: str,
    language_hint: LanguageCode | None = None,
    session_id: str | None = None,
) -> ScamState:
    initial_state: ScamState = {
        "user_text": text,
        "session_id": session_id,
    }
    if language_hint:
        initial_state["language"] = language_hint
    return await scam_workflow.ainvoke(initial_state)
