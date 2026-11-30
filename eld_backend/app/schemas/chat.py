"""Pydantic schemas for persistent chat sessions, messages, and SSE streaming."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field
from app.schemas.analysis import LanguageCode, RiskLevel, ThreatIndicator


class ChatSessionCreate(BaseModel):
    title: str = Field(default="New Conversation", max_length=120)
    language: LanguageCode = "en"


class ChatSessionRename(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)


class ChatSessionOut(BaseModel):
    chat_id: str
    title: str
    language: LanguageCode = "en"
    last_risk_level: RiskLevel | None = None
    created_at: datetime
    updated_at: datetime


class ChatMessageOut(BaseModel):
    message_id: str
    chat_id: str
    user_message: str
    ai_response: str
    risk_level: RiskLevel = "LOW_UNCERTAIN"
    category: str = "SAFE_CONVERSATION"
    indicators: list[ThreatIndicator] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)
    providers_used: list[str] = Field(default_factory=list)
    created_at: datetime


class StreamChatRequest(BaseModel):
    user_message: str = Field(..., min_length=1, max_length=4000)
    language_hint: LanguageCode | None = None
    chat_id: str | None = Field(default=None, max_length=100)
    chat_name: str | None = Field(default="New Conversation", max_length=120)
    save_history: bool = True
    user_time: str | None = Field(default=None, description="Client local system time e.g. 7:45 PM, Sat Nov 28")
    user_timezone: str | None = Field(default=None, description="Client IANA timezone e.g. Asia/Kolkata")
    voice_call_mode: bool = False
