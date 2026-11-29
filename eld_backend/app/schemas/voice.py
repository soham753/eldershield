"""Pydantic schemas for voice turn endpoint."""

from pydantic import BaseModel
from app.schemas.analysis import LanguageCode, ScamAnalysisResult


class VoiceTurnMetadata(BaseModel):
    language_hint: LanguageCode | None = None
    session_id: str | None = None


class VoiceTurnResponse(ScamAnalysisResult):
    stt_provider: str = "demo_fallback"
    latency_ms: int | None = None
