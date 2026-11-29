"""LangGraph nodes implementing hybrid deterministic + Groq LLM scam analysis."""

from app.graph.state import ScamState
from app.schemas.analysis import RiskLevel, ThreatIndicator
from app.services.llm import analyze_with_dual_llm
from app.services.rules import extract_deterministic_rules

RISK_RANK: dict[RiskLevel, int] = {
    "LOW_UNCERTAIN": 0,
    "MEDIUM": 1,
    "HIGH": 2,
}

_LOCAL_GUIDANCE = {
    "gu": ("છેતરપિંડીના સંકેતો મળ્યા છે. કોઈને OTP કે પૈસા આપશો નહીં.", "આ સંદેશ સાચો છે કે નહીં તે હું ખાતરીથી કહી શકતો નથી. અધિકૃત નંબર પર તપાસો.", "શું થયું અથવા તેમણે શું માંગ્યું તેની થોડી વધુ માહિતી આપશો?", ["કૉલ બંધ કરો અને પૈસા કે OTP ન આપો.", "અધિકૃત નંબર પર સ્વતંત્ર રીતે તપાસો.", "નાણાકીય છેતરપિંડી થઈ હોય તો 1930 પર કૉલ કરો."]),
    "hi": ("धोखाधड़ी के संकेत मिले हैं। OTP या पैसे किसी को न दें।", "मैं इस संदेश को सुरक्षित होने की पुष्टि नहीं कर सकता। आधिकारिक नंबर से जाँच करें।", "क्या हुआ या उन्होंने क्या माँगा, इसके बारे में थोड़ा और बताएँ?", ["कॉल बंद करें और पैसे या OTP न दें।", "आधिकारिक नंबर से स्वयं जाँच करें।", "पैसे की धोखाधड़ी हुई हो तो 1930 पर कॉल करें।"]),
    "mr": ("फसवणुकीची चिन्हे आढळली आहेत. OTP किंवा पैसे देऊ नका.", "हा संदेश सुरक्षित आहे याची खात्री करता येत नाही. अधिकृत क्रमांकावर तपासा.", "काय झाले किंवा त्यांनी काय मागितले, अधिक सांगाल का?", ["कॉल बंद करा आणि पैसे किंवा OTP देऊ नका.", "अधिकृत क्रमांकावर स्वतंत्रपणे तपासा.", "आर्थिक फसवणूक झाली असल्यास 1930 वर कॉल करा."]),
    "ta": ("மோசடிக்கான அறிகுறிகள் உள்ளன. OTP அல்லது பணத்தை யாருக்கும் கொடுக்காதீர்கள்.", "இந்தச் செய்தி பாதுகாப்பானது என்று உறுதியாகச் சொல்ல முடியாது. அதிகாரப்பூர்வ எண்ணில் சரிபார்க்கவும்.", "என்ன நடந்தது அல்லது அவர்கள் என்ன கேட்டார்கள் என்பதைச் சொல்ல முடியுமா?", ["அழைப்பைத் துண்டித்து OTP அல்லது பணம் கொடுக்காதீர்கள்.", "அதிகாரப்பூர்வ எண்ணில் தனியாகச் சரிபார்க்கவும்.", "பண மோசடி நடந்திருந்தால் 1930 ஐ அழைக்கவும்."]),
    "bn": ("প্রতারণার লক্ষণ পাওয়া গেছে। কাউকে OTP বা টাকা দেবেন না।", "বার্তাটি নিরাপদ কি না নিশ্চিত বলা যাচ্ছে না। সরকারি বা প্রতিষ্ঠানের নিজস্ব নম্বরে যাচাই করুন।", "কী ঘটেছে বা তারা কী চেয়েছে একটু বলবেন?", ["কল বন্ধ করুন এবং OTP বা টাকা দেবেন না।", "প্রতিষ্ঠানের নিজস্ব নম্বরে যাচাই করুন।", "আর্থিক প্রতারণা হয়ে থাকলে 1930 নম্বরে কল করুন।"]),
}


async def classify_intent(state: ScamState) -> ScamState:
    text = state.get("user_text", "").strip()
    lang = state.get("language") or "en"
    intent = "unclear_input" if len(text.split()) < 2 else "scam_concern"
    return {"language": lang, "intent": intent}


async def extract_indicators(state: ScamState) -> ScamState:
    text = state.get("user_text", "")
    lang = state.get("language", "en")
    assessment = extract_deterministic_rules(text, lang)
    return {
        "rule_risk_level": assessment.risk_level,
        "rule_category": assessment.category,
        "rule_indicators": assessment.indicators,
        "rule_explanation_key": assessment.explanation_key,
        "needs_clarification": assessment.needs_clarification,
    }


async def analyze_scam(state: ScamState) -> ScamState:
    text = state.get("user_text", "")
    lang = state.get("language", "en")
    rule_indicators = state.get("rule_indicators", [])

    # The AI must always think and analyze dynamically on every turn:
    llm_res, _providers = await analyze_with_dual_llm(text, lang, rule_indicators)
    if llm_res is None:
        return {
            "llm_risk_level": None,
            "model_assisted": False,
        }

    return {
        "llm_risk_level": llm_res.risk_level,
        "llm_category": llm_res.category,
        "llm_indicators": llm_res.indicators,
        "llm_explanation": llm_res.explanation,
        "llm_actions": llm_res.recommended_actions,
        "needs_clarification": llm_res.needs_clarification,
        "model_assisted": True,
    }


async def validate_risk(state: ScamState) -> ScamState:
    """Combine deterministic safety floor with LLM evidence; LLM can never downgrade HIGH rule risk."""
    rule_risk: RiskLevel = state.get("rule_risk_level", "LOW_UNCERTAIN")
    llm_risk: RiskLevel | None = state.get("llm_risk_level")

    if llm_risk and RISK_RANK[llm_risk] > RISK_RANK[rule_risk]:
        final_risk: RiskLevel = llm_risk
    else:
        final_risk = rule_risk

    rule_inds = state.get("rule_indicators", [])
    llm_inds = state.get("llm_indicators", [])
    merged: list[ThreatIndicator] = []
    seen: set[str] = set()
    for item in [*rule_inds, *llm_inds]:
        key = item.name.lower()
        if key not in seen:
            seen.add(key)
            merged.append(item)

    category = (
        state.get("rule_category")
        if RISK_RANK[rule_risk] >= RISK_RANK.get(llm_risk or "LOW_UNCERTAIN", 0)
        and state.get("rule_category") not in ("GENERAL_INQUIRY", "NEEDS_CLARIFICATION", None)
        else (state.get("llm_category") or state.get("rule_category") or "GENERAL_INQUIRY")
    )

    return {
        "risk_level": final_risk,
        "category": category,
        "indicators": merged[:20],
    }


async def generate_guidance(state: ScamState) -> ScamState:
    risk: RiskLevel = state.get("risk_level", "LOW_UNCERTAIN")
    model_assisted = bool(state.get("model_assisted", False))
    needs_clarification = bool(state.get("needs_clarification", False))
    llm_explanation = state.get("llm_explanation")
    local = _LOCAL_GUIDANCE.get(state.get("language", "en"))

    # If the AI analyzed and produced a dynamic response, ALWAYS prioritize the AI's thinking:
    llm_risk = state.get("llm_risk_level") or "LOW_UNCERTAIN"
    if model_assisted and llm_explanation and RISK_RANK[llm_risk] >= RISK_RANK[risk]:
        explanation = llm_explanation
        actions = state.get("llm_actions") or (
            [
                "Disconnect the call or message immediately.",
                "Never share OTP, PIN, or banking passwords.",
                "Call 1930 Cybercrime Helpline or notify family.",
            ]
            if risk == "HIGH"
            else ["Verify through official channels before sending money."]
        )
    elif needs_clarification and risk != "HIGH":
        explanation = "Could you share a little more detail about what happened or what was requested?"
        actions = ["Never share OTP, PIN, or passwords.", "Verify independently through official numbers."]
    else:
        explanation = (
            "Warning signs of fraud detected. Genuine authorities never ask for OTPs or urgent money transfers over calls."
            if risk == "HIGH"
            else "No strong threat detected, but always verify unfamiliar requests independently."
        )

        actions = (
            [
                "Disconnect the call or message immediately.",
                "Never share OTP, PIN, or banking passwords.",
                "Call 1930 Cybercrime Helpline or notify family.",
            ]
            if risk == "HIGH"
            else [
                "Never share OTPs or transfer money to unverified callers.",
                "Verify independently through official bank numbers.",
            ]
        )

    if local and not (model_assisted and llm_explanation and RISK_RANK[llm_risk] >= RISK_RANK[risk]):
        high_text, uncertain_text, clarification_text, local_actions = local
        explanation = high_text if risk == "HIGH" else clarification_text if needs_clarification else uncertain_text
        actions = local_actions if risk == "HIGH" else local_actions[:2]

    limitations = [
        "ElderShield is an assistive warning companion, not a guarantee. Always verify financial or legal requests through official channels."
    ]
    if not model_assisted:
        limitations.append(
            "Analyzed using limited deterministic rules because AI analysis was unavailable. Verify independently."
        )

    return {
        "explanation": explanation,
        "recommended_actions": actions[:10],
        "limitations": limitations,
    }
