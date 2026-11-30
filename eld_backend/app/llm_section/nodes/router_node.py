"""Fast intent RouterNode (mirroring Voicera assistant_llm_backend/nodes/router_node.py)."""

import re
import asyncio
from langchain_core.messages import SystemMessage
from app.core.logging import logger
from app.llm_section.llm.llm_config import DualLLMProvider
from app.llm_section.prompts.agent_prompts import get_router_prompt
from app.services.rules import extract_deterministic_rules

VALID_NODES = {
    "companion_node",
    "scam_audit_node",
    "emergency_family_node",
    "education_node",
    "health_routine_node",
    "message_simplifier_node",
}


def _heuristic_route(user_msg: str, lang: str) -> str | None:
    lower = user_msg.strip().lower()
    if re.search(
        r"(already\s*(shared|sent|paid|clicked)|lost\s*money|debited|hacked|1930|બચાવી|પૈસા\s*કપાઈ|पैसे\s*कट\s*गए|ओटीपी\s*बता\s*दिया)",
        lower,
    ):
        return "emergency_family_node"

    # A general educational question is not itself a report of a scam.
    if re.fullmatch(r"(?:what is|what's|explain|how does)\s+(?:a |the |an )?(?:digital arrest|otp|kyc|courier|bank|upi)(?:\s+(?:scam|fraud|work|works))?[?.!\s]*", lower):
        return "education_node"

    assessment = extract_deterministic_rules(user_msg, lang if lang in ("gu", "hi", "en", "mr", "ta", "bn") else "en")
    if assessment.risk_level in ("HIGH", "MEDIUM"):
        return "scam_audit_node"

    if re.search(
        r"(medicine|dawai|dava|tablet|pill|bp|sugar|dose|insulin|routine|wellness|checkin|care|દવા|દવાઓ|દિનચર્યા|તબિયત|આરોગ્ય|दवाई|गोली|औषध|दिनचर्या|सेहत|स्वास्थ्य|औषधे|மருந்து|உடல்நலம்|ওষুধ|স্বাস্থ্য|doctor|appointment|clinic|hospital|તબીબ|ડૉક્ટર|डॉक्टर|अस्पताल|वैद्य|மருத்துவர்|ডাক্তার)",
        lower,
    ):
        return "health_routine_node"

    if re.search(
        r"(explain message|read message|bank message|sms|what does.*mean|decode message|મેસેજ.*સમજાવો|મેસેજ.*વાંચો|मैसेज.*समझाओ|मैसेज.*पढ़ो)",
        lower,
    ):
        return "message_simplifier_node"

    if re.search(r"(what is|how does|learn about|explain|scam types|સ્કેમ\s*વિશે|स्कैम\s*क्या)", lower):
        return "education_node"

    if re.match(r"^(hi|hii|hello|hey|namaste|namaskar|નમસ્તે|હેલો|नमस्ते|हेलो|हाय)[!.\s]*$", lower):
        return "companion_node"

    return None


class RouterNode:
    def __init__(self, provider: DualLLMProvider):
        self.provider = provider

    async def run(self, state: dict) -> dict:
        user_msg = state.get("user_msg") or ""
        if not user_msg and state.get("messages"):
            user_msg = str(state["messages"][-1].content)
        lang = state.get("language") or "en"

        # Fast deterministic routing for obvious safety/greeting intents
        fast = _heuristic_route(user_msg, lang)
        if fast:
            return {"active_node": fast}

        history_pairs = state.get("previous_chat", [])
        history_text = "\n".join(
            f"User: {p.get('user_message', '')}\nAI: {p.get('ai_response', '')}"
            for p in history_pairs[-5:]
        )
        prompt = get_router_prompt(user_msg, history_text)

        for provider_name, model in self.provider.get_primary_and_fallbacks()[:2]:
            try:
                res = await asyncio.wait_for(model.ainvoke([SystemMessage(content=prompt)]), timeout=3.0)  # type: ignore[attr-defined]
                candidate = str(res.content).strip().lower().strip("`")
                if candidate in VALID_NODES:
                    return {"active_node": candidate}
            except Exception as exc:
                logger.warning("Router provider %s failed (%s)", provider_name, type(exc).__name__)
                continue

        return {"active_node": "companion_node"}
