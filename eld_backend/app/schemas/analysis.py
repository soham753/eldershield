"""Pydantic schemas for scam analysis, indicators, and history records."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

LanguageCode = Literal["gu", "hi", "en", "mr", "ta", "bn"]
RiskLevel = Literal["HIGH", "MEDIUM", "LOW_UNCERTAIN"]
InputMode = Literal["voice", "text"]


class ThreatIndicator(BaseModel):
    name: str = Field(..., max_length=120)
    evidence: str = Field(..., max_length=500)


class TextAnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000)
    language_hint: LanguageCode | None = None
    session_id: str | None = Field(default=None, max_length=100)
    save_history: bool = True


class ScamAnalysisResult(BaseModel):
    transcript: str = Field(..., max_length=4000)
    language: LanguageCode = "en"
    risk_level: RiskLevel
    category: str = Field(..., max_length=120)
    indicators: list[ThreatIndicator] = Field(default_factory=list, max_length=20)
    explanation: str = Field(..., max_length=2000)
    recommended_actions: list[str] = Field(default_factory=list, max_length=10)
    model_assisted: bool = False
    needs_clarification: bool = False
    limitations: list[str] = Field(default_factory=list, max_length=10)
    history_id: str | None = None
    demo_mode: bool = False


class HistoryItemSummary(BaseModel):
    id: str
    transcript_preview: str
    language: LanguageCode
    input_mode: InputMode
    risk_level: RiskLevel
    category: str
    explanation: str
    indicators: list[ThreatIndicator] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)
    model_assisted: bool = False
    created_at: datetime


class HistoryListResponse(BaseModel):
    items: list[HistoryItemSummary]
    total: int
