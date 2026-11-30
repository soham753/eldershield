"""Specialist agent nodes + TitleNode mirroring Voicera assistant_llm_backend."""

from langchain_core.messages import AIMessage, SystemMessage
from app.llm_section.llm.llm_config import DualLLMProvider
from app.llm_section.prompts.agent_prompts import (
    get_companion_prompt,
    get_education_prompt,
    get_emergency_prompt,
    get_health_routine_prompt,
    get_message_simplifier_prompt,
    get_scam_audit_prompt,
)
from app.llm_section.tools.safety_tools import ALL_AGENT_TOOLS
from app.llm_section.prompts.local_fallbacks import local_actions, local_fallback
from app.llm_section.prompts.spoken_style import CALL_MODE_STYLE
from app.services.rules import extract_deterministic_rules
from app.core.logging import logger


def _apply_call_style(prompt: str, state: dict) -> str:
    """Append concise live-call guidance only when a voice call turn is active."""
    if state.get("voice_call_mode"):
        return f"{prompt}\n\n{CALL_MODE_STYLE}"
    return prompt


def _format_history(state: dict) -> str:
    pairs = state.get("previous_chat", [])
    lines = []
    for p in pairs[-6:]:
        if p.get("user_message"):
            lines.append(f"User: {p['user_message']}")
        if p.get("ai_response"):
            lines.append(f"AI: {p['ai_response']}")
    return "\n".join(lines)


def _recent_messages(messages: list, limit: int = 12) -> list:
    """Slice recent chat messages while keeping tool-call and tool-result pairs intact."""
    if not messages:
        return []
    start = max(0, len(messages) - limit)
    while start > 0 and getattr(messages[start], "type", None) == "tool":
        start -= 1
    while start < len(messages) and getattr(messages[start], "type", None) == "tool":
        start += 1
    return list(messages[start:])


async def _stream_with_fallback(
    provider: DualLLMProvider,
    messages: list,
    bind_tools: bool = True,
    excluded_tools: set[str] | None = None,
):
    """Stream tokens from Groq/Gemini with automatic provider fallback."""
    unavailable_providers: set[str] = set()
    tools_to_bind = (
        [tool for tool in ALL_AGENT_TOOLS if getattr(tool, "name", "") not in excluded_tools]
        if excluded_tools
        else ALL_AGENT_TOOLS
    )
    for provider_name, base_model in provider.get_primary_and_fallbacks():
        provider_family = provider_name.split(":", 1)[0]
        if provider_family in unavailable_providers:
            continue
        try:
            model = base_model.bind_tools(tools_to_bind) if bind_tools else base_model  # type: ignore[attr-defined]
            full_msg = None
            async for chunk in model.astream(messages):
                if full_msg is None:
                    full_msg = chunk
                else:
                    full_msg += chunk
            if full_msg is not None:
                return full_msg, provider_name
        except Exception as exc:
            status = (
                getattr(exc, "status_code", None)
                or getattr(getattr(exc, "response", None), "status_code", None)
                or getattr(exc, "code", None)
            )
            logger.warning("Chat provider %s unavailable (%s, HTTP status %s)", provider_name, type(exc).__name__, status or "unknown")
            # An authentication, permission or quota failure affects the provider,
            # not just the current model. Still try the other provider.
            if status in (401, 403, 429):
                unavailable_providers.add(provider_family)
            continue
    return None, None


class CompanionNode:
    def __init__(self, provider: DualLLMProvider):
        self.provider = provider

    async def run(self, state: dict) -> dict:
        lang = state.get("language") or "en"
        history_text = _format_history(state)
        user_time = f"{state.get('user_time') or ''} {state.get('user_timezone') or ''}".strip()
        sys_prompt = _apply_call_style(get_companion_prompt(lang, history_text, user_time), state)
        msgs = [SystemMessage(content=sys_prompt)] + _recent_messages(state["messages"], 12)

        response, used = await _stream_with_fallback(self.provider, msgs, bind_tools=True)
        if response is None:
            response = AIMessage(content=local_fallback(lang, "companion"))

        providers = list(state.get("providers_used", []))
        if used and used not in providers:
            providers.append(used)

        return {
            "messages": [response],
            "active_node": "companion_node",
            "risk_level": state.get("risk_level", "LOW_UNCERTAIN"),
            "category": state.get("category", "SAFE_CONVERSATION"),
            "providers_used": providers,
        }


class ScamAuditNode:
    def __init__(self, provider: DualLLMProvider):
        self.provider = provider

    async def run(self, state: dict) -> dict:
        lang = state.get("language") or "en"
        valid_lang = lang if lang in ("gu", "hi", "en", "mr", "ta", "bn") else "en"
        user_msg = state.get("user_msg") or str(state["messages"][-1].content)
        assessment = extract_deterministic_rules(user_msg, valid_lang)  # type: ignore[arg-type]

        rule_summary = (
            f"Risk Level: {assessment.risk_level}, Category: {assessment.category}, "
            f"Indicators: {[i.name for i in assessment.indicators]}"
        )
        sys_prompt = _apply_call_style(get_scam_audit_prompt(lang, _format_history(state), rule_summary), state)
        msgs = [SystemMessage(content=sys_prompt)] + _recent_messages(state["messages"], 12)

        response, used = await _stream_with_fallback(
            self.provider,
            msgs,
            bind_tools=True,
            excluded_tools={"transfer_to_scam_audit"},
        )
        if response is None:
            key = "scam_high" if assessment.risk_level == "HIGH" else "scam_uncertain"
            response = AIMessage(content=local_fallback(lang, key))

        providers = list(state.get("providers_used", []))
        if used and used not in providers:
            providers.append(used)

        actions = local_actions(lang)
        if assessment.risk_level != "HIGH":
            actions = actions[:2]

        return {
            "messages": [response],
            "active_node": "scam_audit_node",
            "risk_level": assessment.risk_level,
            "category": assessment.category,
            "indicators": [i.model_dump() for i in assessment.indicators],
            "recommended_actions": actions,
            "providers_used": providers,
        }


class EmergencyFamilyNode:
    def __init__(self, provider: DualLLMProvider):
        self.provider = provider

    async def run(self, state: dict) -> dict:
        lang = state.get("language") or "en"
        sys_prompt = _apply_call_style(get_emergency_prompt(lang, _format_history(state)), state)
        msgs = [SystemMessage(content=sys_prompt)] + _recent_messages(state["messages"], 12)

        response, used = await _stream_with_fallback(
            self.provider,
            msgs,
            bind_tools=True,
            excluded_tools={"transfer_to_emergency_family"},
        )
        if response is None:
            response = AIMessage(content=local_fallback(lang, "emergency"))

        providers = list(state.get("providers_used", []))
        if used and used not in providers:
            providers.append(used)

        return {
            "messages": [response],
            "active_node": "emergency_family_node",
            "risk_level": "HIGH",
            "category": "EMERGENCY_ASSISTANCE",
            "recommended_actions": local_actions(lang),
            "providers_used": providers,
        }


class EducationNode:
    def __init__(self, provider: DualLLMProvider):
        self.provider = provider

    async def run(self, state: dict) -> dict:
        lang = state.get("language") or "en"
        sys_prompt = _apply_call_style(get_education_prompt(lang, _format_history(state)), state)
        msgs = [SystemMessage(content=sys_prompt)] + _recent_messages(state["messages"], 12)

        response, used = await _stream_with_fallback(self.provider, msgs, bind_tools=False)
        if response is None:
            response = AIMessage(content=local_fallback(lang, "education"))

        providers = list(state.get("providers_used", []))
        if used and used not in providers:
            providers.append(used)

        return {
            "messages": [response],
            "active_node": "education_node",
            "risk_level": "LOW_UNCERTAIN",
            "category": "SAFETY_EDUCATION",
            "providers_used": providers,
        }


class HealthRoutineNode:
    def __init__(self, provider: DualLLMProvider):
        self.provider = provider

    async def run(self, state: dict) -> dict:
        lang = state.get("language") or "en"
        user_time = f"{state.get('user_time') or ''} {state.get('user_timezone') or ''}".strip()
        sys_prompt = _apply_call_style(get_health_routine_prompt(lang, _format_history(state), user_time), state)
        msgs = [SystemMessage(content=sys_prompt)] + _recent_messages(state["messages"], 12)

        response, used = await _stream_with_fallback(self.provider, msgs, bind_tools=True)
        if response is None:
            response = AIMessage(content=local_fallback(lang, "health"))

        providers = list(state.get("providers_used", []))
        if used and used not in providers:
            providers.append(used)

        return {
            "messages": [response],
            "active_node": "health_routine_node",
            "risk_level": "LOW_UNCERTAIN",
            "category": "HEALTH_ROUTINE",
            "providers_used": providers,
        }


class MessageSimplifierNode:
    def __init__(self, provider: DualLLMProvider):
        self.provider = provider

    async def run(self, state: dict) -> dict:
        lang = state.get("language") or "en"
        sys_prompt = _apply_call_style(get_message_simplifier_prompt(lang, _format_history(state)), state)
        msgs = [SystemMessage(content=sys_prompt)] + _recent_messages(state["messages"], 12)

        response, used = await _stream_with_fallback(self.provider, msgs, bind_tools=True)
        if response is None:
            response = AIMessage(content=local_fallback(lang, "simplifier"))

        providers = list(state.get("providers_used", []))
        if used and used not in providers:
            providers.append(used)

        return {
            "messages": [response],
            "active_node": "message_simplifier_node",
            "risk_level": state.get("risk_level", "LOW_UNCERTAIN"),
            "category": "MESSAGE_SIMPLIFICATION",
            "providers_used": providers,
        }


class TitleNode:
    def __init__(self, provider: DualLLMProvider):
        self.provider = provider

    async def run(self, state: dict) -> dict:
        lang = state.get("language") or "en"
        user_msg = state.get("user_msg") or ""
        ai_msg = state.get("ai_msg") or ""
        prompt = (
            f"Create a very short 3 to 5 word title in '{lang}' for this ElderShield safety chat. "
            f"Return ONLY the plain title without quotes.\nUser: {user_msg[:200]}\nAI: {ai_msg[:200]}"
        )
        for provider_name, model in self.provider.get_primary_and_fallbacks():
            try:
                res = await model.ainvoke([SystemMessage(content=prompt)])  # type: ignore[attr-defined]
                content = res.content
                if isinstance(content, list):
                    title = "".join(
                        b.get("text", "") if isinstance(b, dict) else str(b)
                        for b in content
                    ).strip().strip('"').strip("'")
                else:
                    title = str(content).strip().strip('"').strip("'")
                if title:
                    return {"chat_name": title[:80]}
            except Exception as exc:
                logger.warning("Title provider %s failed (%s)", provider_name, type(exc).__name__)
                continue
        return {"chat_name": "Safety Check"}
