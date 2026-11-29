"""Streaming LangGraph orchestrator (mirroring Voicera llm_main.py, without RAG)."""

import asyncio
import json
from langchain_core.messages import HumanMessage
from app.llm_section.graph.graph import ChatGraphBuilder, TitleGraphBuilder
from app.llm_section.llm.llm_config import DualLLMProvider
from app.repositories.chats import ChatsRepository
from app.schemas.analysis import LanguageCode, RiskLevel, ThreatIndicator

_provider = DualLLMProvider()
_chat_graph = ChatGraphBuilder(_provider).workflow.compile()
_title_graph = TitleGraphBuilder(_provider).workflow.compile()

ACTIVE_STREAM_NODES = {
    "companion_node",
    "scam_audit_node",
    "emergency_family_node",
    "education_node",
    "health_routine_node",
    "message_simplifier_node",
}

SUGGESTED_REPLIES_BY_CATEGORY: dict[str, dict[str, list[str]]] = {
    "HEALTH_ROUTINE": {
        "gu": [
            "મેં મારી સવારની દવા લઈ લીધી છે",
            "મારી આગામી ડૉક્ટર મુલાકાત ક્યારે છે?",
            "મને દવાના સમય યાદ અપાવો",
        ],
        "hi": [
            "मैंने सुबह की दवाई ले ली है",
            "मेरी अगली डॉक्टर विज़िट कब है?",
            "मुझे दवाइयों का समय याद दिलाएं",
        ],
        "en": [
            "I took my morning medicine",
            "When is my next doctor appointment?",
            "Remind me of my medicine timings",
        ],
    },
    "SAFE_CONVERSATION": {
        "gu": [
            "આજની મારી દિનચર્યા શું છે?",
            "કોઈ અજાણ્યા કોલ કે મેસેજની તપાસ કરો",
            "આ બેંક SMS સરળ શબ્દોમાં સમજાવો",
        ],
        "hi": [
            "आज की मेरी दिनचर्या क्या है?",
            "किसी अनजान कॉल या मैसेज की जांच करें",
            "इस बैंक SMS को सरल शब्दों में समझाएं",
        ],
        "en": [
            "What is my wellness routine for today?",
            "Check a suspicious call or message",
            "Explain what this bank SMS means",
        ],
    },
    "DEFAULT": {
        "gu": [
            "શું મારે આ નંબર બ્લોક કરવો જોઈએ?",
            "જો મેં ભૂલથી OTP આપ્યો હોય તો શું કરવું?",
            "મારા પરિવારને કેવી રીતે જાણ કરવી?",
        ],
        "hi": [
            "क्या मुझे यह नंबर ब्लॉक कर देना चाहिए?",
            "अगर मैंने गलती से OTP दे दिया तो क्या करूँ?",
            "अपने परिवार को कैसे सूचित करूँ?",
        ],
        "en": [
            "Should I block this phone number?",
            "What if I already shared an OTP?",
            "How do I alert my family?",
        ],
    },
}


def get_chat_graph():
    return _chat_graph


async def generate_chat_title(
    chat_id: str,
    user_message: str,
    ai_response: str,
    language: str,
    repo: ChatsRepository,
) -> str | None:
    try:
        res = await _title_graph.ainvoke(
            {
                "messages": [],
                "chat_id": chat_id,
                "chat_name": "New Conversation",
                "language": language,
                "user_msg": user_message,
                "ai_msg": ai_response,
                "previous_chat": [],
            }
        )
        new_title = res.get("chat_name", "Safety Check")
        await repo.update_session_meta(chat_id=chat_id, title=new_title)
        return new_title
    except Exception:
        return None


async def stream_chat_with_ai(
    user_message: str,
    chat_id: str,
    chat_name: str,
    language: LanguageCode,
    repo: ChatsRepository,
    user_time: str | None = None,
    user_timezone: str | None = None,
    save_history: bool = True,
):
    """Stream SSE text tokens from active specialist LangGraph node, then emit |META| and |TITLE|."""
    prev_msgs = await repo.list_messages(chat_id=chat_id, limit=10) if save_history else []
    previous_chat = [
        {"user_message": m.user_message, "ai_response": m.ai_response}
        for m in prev_msgs
    ]

    full_response = ""
    final_output: dict | None = None

    async for event in _chat_graph.astream_events(
        {
            "messages": [HumanMessage(content=user_message)],
            "chat_id": chat_id,
            "chat_name": chat_name,
            "language": language,
            "user_msg": user_message,
            "ai_msg": None,
            "previous_chat": previous_chat,
            "user_time": user_time,
            "user_timezone": user_timezone,
            "db": repo.db,
        },
        config={"recursion_limit": 25},
        version="v2",
    ):
        if event["event"] == "on_chain_end":
            out = event["data"].get("output")
            if isinstance(out, dict) and (
                event.get("name") == "LangGraph" or "risk_level" in out
            ):
                final_output = out
            # Only publish a completed specialist response, never partial text from
            # a failed provider or a tool-call turn that still needs verification.
            if event.get("name") in ACTIVE_STREAM_NODES and isinstance(out, dict):
                messages = out.get("messages") or []
                message = messages[-1] if messages else None
                content = getattr(message, "content", None)
                if not full_response and message and not getattr(message, "tool_calls", None) and isinstance(content, str) and content.strip():
                    full_response = content
                    yield content

    # Fallback if a node returned a deterministic AIMessage without streaming chunks
    if not full_response and final_output and final_output.get("messages"):
        last_msg = final_output["messages"][-1]
        text = str(getattr(last_msg, "content", "") or "")
        if text:
            full_response = text
            yield text

    risk_level: RiskLevel = (final_output or {}).get("risk_level", "LOW_UNCERTAIN")
    category: str = (final_output or {}).get("category", "SAFE_CONVERSATION")
    raw_inds = (final_output or {}).get("indicators", [])
    indicators = [ThreatIndicator(**i) if isinstance(i, dict) else i for i in raw_inds]
    recommended_actions: list[str] = (final_output or {}).get("recommended_actions", [])
    providers_used: list[str] = (final_output or {}).get("providers_used", [])

    if save_history:
        await repo.save_message(
            chat_id=chat_id,
            user_message=user_message,
            ai_response=full_response,
            risk_level=risk_level,
            category=category,
            indicators=indicators,
            recommended_actions=recommended_actions,
            providers_used=providers_used,
        )

    meta_payload = {
        "chat_id": chat_id,
        "risk_level": risk_level,
        "category": category,
        "indicators": [i.model_dump() for i in indicators],
        "recommended_actions": recommended_actions,
        "suggested_replies": (
            SUGGESTED_REPLIES_BY_CATEGORY.get(category, SUGGESTED_REPLIES_BY_CATEGORY["DEFAULT"])
        ).get(language, SUGGESTED_REPLIES_BY_CATEGORY["DEFAULT"]["en"]),
        "providers_used": providers_used,
    }
    yield f"\n|META|:{json.dumps(meta_payload, ensure_ascii=False)}"

    if save_history and chat_name in ("New Conversation", "NewChat", "") and full_response:
        try:
            title = await asyncio.wait_for(
                generate_chat_title(chat_id, user_message, full_response, language, repo),
                timeout=2.5,
            )
            if title:
                yield f"\n|TITLE|:{title}"
        except Exception:
            asyncio.create_task(
                generate_chat_title(chat_id, user_message, full_response, language, repo)
            )
