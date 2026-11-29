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
from app.services.rules import extract_deterministic_rules
from app.core.config import get_settings
from app.core.logging import logger


def _format_history(state: dict) -> str:
    pairs = state.get("previous_chat", [])
    lines = []
    for p in pairs[-6:]:
        if p.get("user_message"):
            lines.append(f"User: {p['user_message']}")
        if p.get("ai_response"):
            lines.append(f"AI: {p['ai_response']}")
    return "\n".join(lines)


async def _stream_with_fallback(
    provider: DualLLMProvider,
    messages: list,
    bind_tools: bool = True,
):
    """Stream tokens from Groq/Gemini with automatic provider fallback."""
    for provider_name, base_model in provider.get_primary_and_fallbacks():
        try:
            model = base_model.bind_tools(ALL_AGENT_TOOLS) if bind_tools else base_model  # type: ignore[attr-defined]
            full_msg = None
            async for chunk in model.astream(messages):
                if full_msg is None:
                    full_msg = chunk
                else:
                    full_msg += chunk
            if full_msg is not None:
                return full_msg, provider_name
        except Exception as exc:
            logger.warning("Chat provider %s unavailable (%s)", provider_name, type(exc).__name__)
            continue
    return None, None


class CompanionNode:
    def __init__(self, provider: DualLLMProvider):
        self.provider = provider

    async def run(self, state: dict) -> dict:
        lang = state.get("language") or "en"
        history_text = _format_history(state)
        user_time = f"{state.get('user_time') or ''} {state.get('user_timezone') or ''}".strip()
        sys_prompt = get_companion_prompt(lang, history_text, user_time)
        msgs = [SystemMessage(content=sys_prompt)] + state["messages"][-12:]

        response, used = await _stream_with_fallback(self.provider, msgs, bind_tools=True)
        if response is None:
            fallback_text = {
                "gu": "નમસ્તે! હું કવચ છું, તમારો AI સંભાળ અને સુરક્ષા સાથીદાર. (નોંધ: AI API કી રૂપરેખાંકિત નથી; સ્થાનિક સુરક્ષા મોડમાં ચાલી રહ્યું છે). કોઈ શંકાસ્પદ કૉલ કે મેસેજ વિશે મને જણાવો.",
                "hi": "नमस्ते! मैं कवच हूँ, आपका AI देखभाल और सुरक्षा साथी। (सूचना: AI API की सेट नहीं है; सुरक्षित स्थानीय मोड सक्रिय है)। कोई भी संदिग्ध कॉल या मैसेज आया हो तो मुझे बताएं।",
                "en": "Namaste! I am Kavach, your AI elder care and safety companion. (Notice: AI API key not set; running in local safety mode). Tell me if you received any suspicious call or message.",
            }.get(lang, "Namaste! (Notice: AI API key not set; running in local safety mode). How can I help protect you today?")
            if get_settings().is_ai_configured:
                fallback_text = "The AI service is currently unavailable. Please try again. Basic safety guidance remains available."
            response = AIMessage(content=fallback_text)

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
        sys_prompt = get_scam_audit_prompt(lang, _format_history(state), rule_summary)
        msgs = [SystemMessage(content=sys_prompt)] + state["messages"][-12:]

        response, used = await _stream_with_fallback(self.provider, msgs, bind_tools=True)
        if response is None:
            text = (
                f"⚠️ {'AI service unavailable' if get_settings().is_ai_configured else 'AI API key not configured'}. Running rule-based safety evaluation:\n"
                f"• Risk Level: {assessment.risk_level}\n"
                f"• Category: {assessment.category}\n"
                "Advice: Never share OTPs, PINs, passwords, or send money over phone calls or SMS."
            )
            response = AIMessage(content=text)

        providers = list(state.get("providers_used", []))
        if used and used not in providers:
            providers.append(used)

        actions = (
            [
                "Disconnect the call immediately.",
                "Never share OTP or PIN.",
                "Call 1930 Cyber helpline.",
            ]
            if assessment.risk_level == "HIGH"
            else [
                "Verify independently before sharing personal details.",
                "Check official customer support numbers.",
            ]
        )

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
        sys_prompt = get_emergency_prompt(lang, _format_history(state))
        msgs = [SystemMessage(content=sys_prompt)] + state["messages"][-12:]

        response, used = await _stream_with_fallback(self.provider, msgs, bind_tools=True)
        if response is None:
            text = "Emergency alert: If you shared an OTP or sent money, disconnect immediately and call 1930 Cyber Helpline or alert family."
            response = AIMessage(content=text)

        providers = list(state.get("providers_used", []))
        if used and used not in providers:
            providers.append(used)

        return {
            "messages": [response],
            "active_node": "emergency_family_node",
            "risk_level": "HIGH",
            "category": "EMERGENCY_ASSISTANCE",
            "recommended_actions": [
                "Disconnect the call immediately.",
                "Call 1930 Cybercrime helpline.",
                "Alert a trusted family member.",
            ],
            "providers_used": providers,
        }


class EducationNode:
    def __init__(self, provider: DualLLMProvider):
        self.provider = provider

    async def run(self, state: dict) -> dict:
        lang = state.get("language") or "en"
        sys_prompt = get_education_prompt(lang, _format_history(state))
        msgs = [SystemMessage(content=sys_prompt)] + state["messages"][-12:]

        response, used = await _stream_with_fallback(self.provider, msgs, bind_tools=False)
        if response is None:
            response = AIMessage(
                content="Remember: Police, CBI, and banks never ask for OTPs or urgent money transfers over calls."
            )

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
        sys_prompt = get_health_routine_prompt(lang, _format_history(state), user_time)
        msgs = [SystemMessage(content=sys_prompt)] + state["messages"][-12:]

        response, used = await _stream_with_fallback(self.provider, msgs, bind_tools=True)
        if response is None:
            fallback = {
                "gu": "મેં તમારી દિનચર્યા વિગતો નોંધી લીધી છે. (નોંધ: AI API કી સેટ નથી; સ્થાનિક મોડ સક્રિય છે). નિયમિત પાણી પીવાનું ભૂલતા નહીં.",
                "hi": "मैंने आपकी दिनचर्या नोट कर ली है। (सूचना: AI API की सेट नहीं है; स्थानीय मोड सक्रिय है)। समय पर पानी जरूर पिएं।",
                "en": "I could not save your routine because the AI service is unavailable. Please use the routine screen to record it.",
            }.get(lang, "I have noted your routine. (Notice: AI API key not set). Take good care of your health.")
            response = AIMessage(content="The AI service is unavailable. I could not save your routine; use the routine screen to record it.")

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
        sys_prompt = get_message_simplifier_prompt(lang, _format_history(state))
        msgs = [SystemMessage(content=sys_prompt)] + state["messages"][-12:]

        response, used = await _stream_with_fallback(self.provider, msgs, bind_tools=True)
        if response is None:
            fallback = {
                "gu": "આ સંદેશ સરળ શબ્દોમાં કહે છે કે કોઈ અજાણ્યા સાથે ઓટીપી શેર કરશો નહીં. જો શંકા હોય તો કુટુંબને જણાવો.",
                "hi": "यह संदेश सरल शब्दों में कहता है कि किसी अनजान व्यक्ति से ओटीपी साझा न करें। यदि संदेह हो तो परिवार को बताएं।",
                "en": "I cannot interpret this message without the AI service. Do not share OTPs or passwords; verify it independently.",
            }.get(lang, "This message does not require you to share passwords or money.")
            response = AIMessage(content="I cannot interpret this message without the AI service. Verify it independently and do not share OTPs or passwords.")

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
        for _, model in self.provider.get_primary_and_fallbacks():
            try:
                res = await model.ainvoke([SystemMessage(content=prompt)])  # type: ignore[attr-defined]
                title = str(res.content).strip().strip('"').strip("'")
                if title:
                    return {"chat_name": title[:80]}
            except Exception:
                continue
        return {"chat_name": "Safety Check"}
