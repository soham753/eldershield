"""Text scam analysis endpoint sharing the same LangGraph workflow as voice."""

from fastapi import APIRouter, Request
from app.core.config import get_settings
from app.graph.workflow import run_scam_analysis
from app.repositories.scam_checks import ScamChecksRepository
from app.schemas.analysis import ScamAnalysisResult, TextAnalyzeRequest

router = APIRouter(tags=["analysis"])


@router.post("/analyze/text", response_model=ScamAnalysisResult)
async def analyze_text(payload: TextAnalyzeRequest, request: Request) -> ScamAnalysisResult:
    settings = get_settings()
    state = await run_scam_analysis(
        text=payload.text,
        language_hint=payload.language_hint,
        session_id=payload.session_id,
    )

    result = ScamAnalysisResult(
        transcript=payload.text.strip(),
        language=state.get("language", payload.language_hint or "en"),
        risk_level=state["risk_level"],
        category=state["category"],
        indicators=state.get("indicators", []),
        explanation=state["explanation"],
        recommended_actions=state.get("recommended_actions", []),
        model_assisted=bool(state.get("model_assisted", False)),
        needs_clarification=bool(state.get("needs_clarification", False)),
        limitations=state.get("limitations", []),
        demo_mode=not settings.is_ai_configured,
    )

    if payload.save_history:
        db = getattr(request.app.state, "db", None)
        repo = ScamChecksRepository(db)
        result.history_id = await repo.save_check(
            result=result,
            input_mode="text",
            session_id=payload.session_id,
        )

    return result
