"""LangGraph state definition for ElderShield scam analysis."""

from typing import TypedDict
from app.schemas.analysis import LanguageCode, RiskLevel, ThreatIndicator


class ScamState(TypedDict, total=False):
    session_id: str | None
    user_text: str
    language: LanguageCode
    intent: str
    rule_risk_level: RiskLevel
    rule_category: str
    rule_indicators: list[ThreatIndicator]
    rule_explanation_key: str
    llm_risk_level: RiskLevel | None
    llm_category: str | None
    llm_indicators: list[ThreatIndicator]
    llm_explanation: str | None
    llm_actions: list[str]
    risk_level: RiskLevel
    category: str
    indicators: list[ThreatIndicator]
    explanation: str
    recommended_actions: list[str]
    needs_clarification: bool
    model_assisted: bool
    limitations: list[str]
