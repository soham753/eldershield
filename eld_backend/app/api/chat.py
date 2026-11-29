"""Conversational multi-turn safety chat endpoints (JSON + Voicera-style SSE streaming & sessions)."""

from typing import Literal
from uuid import uuid4
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from app.core.config import get_settings
from app.graph.nodes import RISK_RANK
from app.llm_section.llm_main import stream_chat_with_ai
from app.repositories.chats import ChatsRepository
from app.repositories.scam_checks import ScamChecksRepository
from app.schemas.analysis import (
    LanguageCode,
    RiskLevel,
    ScamAnalysisResult,
    ThreatIndicator,
)
from app.schemas.chat import (
    ChatMessageOut,
    ChatSessionCreate,
    ChatSessionOut,
    ChatSessionRename,
    StreamChatRequest,
)
from app.services.llm import chat_with_dual_llm
from app.services.rules import extract_deterministic_rules

router = APIRouter(tags=["chat"])


@router.post("/chat/sessions", response_model=ChatSessionOut, status_code=201)
async def create_chat_session(payload: ChatSessionCreate, request: Request) -> ChatSessionOut:
    db = getattr(request.app.state, "db", None)
    repo = ChatsRepository(db)
    return await repo.create_session(title=payload.title, language=payload.language)


@router.get("/chat/sessions", response_model=list[ChatSessionOut])
async def list_chat_sessions(request: Request) -> list[ChatSessionOut]:
    db = getattr(request.app.state, "db", None)
    repo = ChatsRepository(db)
    return await repo.list_sessions()


@router.patch("/chat/sessions/{chat_id}", response_model=ChatSessionOut)
async def rename_chat_session(
    chat_id: str,
    payload: ChatSessionRename,
    request: Request,
) -> ChatSessionOut:
    db = getattr(request.app.state, "db", None)
    repo = ChatsRepository(db)
    updated = await repo.update_session_meta(chat_id=chat_id, title=payload.title)
    if not updated:
        raise HTTPException(status_code=404, detail="Chat session not found.")
    return updated


@router.delete("/chat/sessions/{chat_id}")
async def delete_chat_session(chat_id: str, request: Request) -> dict:
    db = getattr(request.app.state, "db", None)
    repo = ChatsRepository(db)
    ok = await repo.delete_session(chat_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Chat session not found.")
    return {"status": "deleted", "chat_id": chat_id}


@router.get("/chat/sessions/{chat_id}/messages", response_model=list[ChatMessageOut])
async def list_chat_messages(chat_id: str, request: Request) -> list[ChatMessageOut]:
    db = getattr(request.app.state, "db", None)
    repo = ChatsRepository(db)
    return await repo.list_messages(chat_id=chat_id)


@router.post("/chat/stream")
async def stream_chat(payload: StreamChatRequest, request: Request) -> StreamingResponse:
    db = getattr(request.app.state, "db", None)
    repo = ChatsRepository(db)
    lang: LanguageCode = payload.language_hint or "en"

    chat_id = payload.chat_id
    chat_name = payload.chat_name or "New Conversation"
    if not payload.save_history:
        # A private turn uses an ephemeral id and does not create or modify a session.
        chat_id = chat_id or uuid4().hex[:24]
    elif not chat_id:
        session = await repo.create_session(title=chat_name, language=lang)
        chat_id = session.chat_id
        chat_name = session.title
    else:
        existing = await repo.get_session(chat_id)
        if not existing:
            session = await repo.create_session(title=chat_name, language=lang, chat_id=chat_id)
            chat_name = session.title
        else:
            chat_name = existing.title

    return StreamingResponse(
        stream_chat_with_ai(
            user_message=payload.user_message,
            chat_id=chat_id,
            chat_name=chat_name,
            language=lang,
            repo=repo,
            user_time=payload.user_time,
            user_timezone=payload.user_timezone,
            save_history=payload.save_history,
        ),
        media_type="text/event-stream",
        headers={"X-Chat-Id": chat_id},
    )


class ChatTurnMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(..., min_length=1, max_length=4000)


class ChatTurnRequest(BaseModel):
    messages: list[ChatTurnMessage] = Field(..., min_length=1, max_length=30)
    language_hint: LanguageCode | None = None
    session_id: str | None = Field(default=None, max_length=100)
    save_history: bool = True


class ChatTurnResponse(BaseModel):
    reply: str
    language: LanguageCode
    risk_level: RiskLevel
    category: str
    indicators: list[ThreatIndicator] = Field(default_factory=list)
    recommended_actions: list[str] = Field(default_factory=list)
    suggested_replies: list[str] = Field(default_factory=list)
    providers_used: list[str] = Field(default_factory=list)
    model_assisted: bool = False
    demo_mode: bool = False
    history_id: str | None = None


DEFAULT_SUGGESTED_REPLIES: dict[LanguageCode, list[str]] = {
    "gu": [
        "શું મારે આ નંબર બ્લોક કરવો જોઈએ?",
        "જો મેં ભૂલથી લિંક ખોલી હોય તો શું કરવું?",
        "મારા પરિવારને કેવી રીતે જાણ કરવી?",
    ],
    "hi": [
        "क्या मुझे यह नंबर ब्लॉक कर देना चाहिए?",
        "अगर मैंने गलती से लिंक खोल दिया हो तो क्या करूँ?",
        "अपने परिवार को कैसे सूचित करूँ?",
    ],
    "en": [
        "Should I block this phone number?",
        "What if I already clicked the link?",
        "How do I alert my family?",
    ],
}


@router.post("/chat", response_model=ChatTurnResponse)
async def conversational_turn(
    payload: ChatTurnRequest,
    request: Request,
) -> ChatTurnResponse:
    settings = get_settings()
    latest_user_msg = next(
        (m.content for m in reversed(payload.messages) if m.role == "user"),
        payload.messages[-1].content,
    )
    lang: LanguageCode = payload.language_hint or "en"

    # Evaluate deterministic rule floor on latest message + combined user context
    combined_user_text = " ".join(m.content for m in payload.messages if m.role == "user")
    rule_assessment = extract_deterministic_rules(combined_user_text, lang)

    msg_dicts = [{"role": m.role, "content": m.content} for m in payload.messages]
    llm_res, providers_used = await chat_with_dual_llm(
        messages=msg_dicts,
        language=lang,
        rule_indicators=rule_assessment.indicators,
    )

    if llm_res is not None:
        # Rule floor cannot be downgraded
        final_risk: RiskLevel = (
            llm_res.risk_level
            if RISK_RANK[llm_res.risk_level] > RISK_RANK[rule_assessment.risk_level]
            else rule_assessment.risk_level
        )
        category = (
            rule_assessment.category
            if RISK_RANK[rule_assessment.risk_level] >= RISK_RANK[llm_res.risk_level]
            and rule_assessment.category not in ("GENERAL_INQUIRY", "NEEDS_CLARIFICATION")
            else llm_res.category
        )
        merged_inds: list[ThreatIndicator] = []
        seen: set[str] = set()
        for item in [*rule_assessment.indicators, *llm_res.indicators]:
            k = item.name.lower()
            if k not in seen:
                seen.add(k)
                merged_inds.append(item)

        reply = llm_res.reply
        actions = llm_res.recommended_actions or (
            ["Disconnect the call immediately.", "Never share OTP or PIN.", "Call 1930 Cyber helpline."]
            if final_risk == "HIGH"
            else ["Verify independently before sharing personal details."]
        )
        suggested = llm_res.suggested_replies or DEFAULT_SUGGESTED_REPLIES.get(lang, [])
        model_assisted = True
    else:
        final_risk = rule_assessment.risk_level
        category = rule_assessment.category
        merged_inds = rule_assessment.indicators
        reply = (
            "Warning signs of fraud detected. Never share OTPs, PINs, or passwords over the phone."
            if final_risk == "HIGH"
            else "No strong threats found, but always keep your banking details private."
        )
        actions = (
            ["Disconnect the call immediately.", "Never share OTP or PIN.", "Call 1930 Cyber helpline."]
            if final_risk == "HIGH"
            else ["Verify independently before sharing personal details."]
        )
        suggested = DEFAULT_SUGGESTED_REPLIES.get(lang, [])
        model_assisted = False

    history_id: str | None = None
    if payload.save_history and len(latest_user_msg.split()) >= 3:
        db = getattr(request.app.state, "db", None)
        repo = ScamChecksRepository(db)
        scam_res = ScamAnalysisResult(
            transcript=latest_user_msg.strip(),
            language=lang,
            risk_level=final_risk,
            category=category,
            indicators=merged_inds,
            explanation=reply,
            recommended_actions=actions,
            model_assisted=model_assisted,
            needs_clarification=False,
            limitations=[],
            demo_mode=not settings.is_ai_configured,
        )
        history_id = await repo.save_check(
            result=scam_res,
            input_mode="text",
            session_id=payload.session_id,
        )

    return ChatTurnResponse(
        reply=reply,
        language=lang,
        risk_level=final_risk,
        category=category,
        indicators=merged_inds,
        recommended_actions=actions,
        suggested_replies=suggested,
        providers_used=providers_used,
        model_assisted=model_assisted,
        demo_mode=not settings.is_ai_configured,
        history_id=history_id,
    )
