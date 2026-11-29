"""Deterministic multilingual rule-based threat extraction engine (safety floor)."""

import re
from dataclasses import dataclass, field
from app.schemas.analysis import LanguageCode, RiskLevel, ThreatIndicator


@dataclass
class RuleAssessment:
    risk_level: RiskLevel
    category: str
    indicators: list[ThreatIndicator] = field(default_factory=list)
    explanation_key: str = "uncertain_explanation"
    needs_clarification: bool = False


RULE_PATTERNS: list[tuple[str, str, RiskLevel, str, list[str]]] = [
    (
        "Digital arrest / Police impersonation",
        "DIGITAL_ARREST",
        "HIGH",
        "digital_arrest_explanation",
        [
            r"digital\s*arrest",
            r"(डिजिटल\s*अटक|கைது|গ্রেপ্তার|ডিজিটাল\s*অ্যারেস্ট)",
            r"ડિજિટલ\s*ધરપકડ",
            r"डिजिटल\s*अरेस्ट",
            r"\b(police|cbi|ncb|ed|crime\s*branch|cyber\s*cell|court|warrant|arrest)\b",
            r"(પોલીસ|સીબીઆઈ|વોરંટ|ધરપકડ|કેસ|જેલ)",
            r"(पुलिस|सीबीआई|वारंट|गिरफ्तार|केस|जेल|थाना)",
            r"(aadhaar|aadhar|આધાર|आधार).{0,40}(block|crime|case|illegal|બંધ|બ્લોક|પકડાયું|बंद|मामला|अपराध)",
        ],
    ),
    (
        "OTP / PIN / Password request",
        "BANK_OTP_FRAUD",
        "HIGH",
        "bank_otp_explanation",
        [
            r"\b(otp|o\.t\.p|pin|cvv|mpin|upi\s*pin|password)\b",
            r"(ओटीपी|पासवर्ड|ஓடிபி|கடவுச்சொல்|ওটিপি|পাসওয়ার্ড)",
            r"(ઓટીપી|પિન|પાસવર્ડ)",
            r"(ओटीपी|पिन|पासवर्ड)",
        ],
    ),
    (
        "Remote-access app / APK install request",
        "REMOTE_ACCESS_SCAM",
        "HIGH",
        "remote_access_explanation",
        [
            r"\b(anydesk|teamviewer|quicksupport|rustdesk|screen\s*share|\.apk)\b",
            r"(એનીડેસ્ક|સ્ક્રીન\s*શેર|એપ\s*ડાઉનલોડ)",
            r"(एनीडेस्क|स्क्रीन\s*शेयर|ऐप\s*डाउनलोड|इंस्टॉल)",
        ],
    ),
    (
        "Courier / Customs / Narcotics impersonation",
        "COURIER_IMPERSONATION",
        "HIGH",
        "courier_scam_explanation",
        [
            r"\b(fedex|dhl|bluedart|courier|customs|parcel|narcotics|drugs|illegal\s*passport)\b",
            r"(કુરિયર|પાર્સલ|કસ્ટમ|ડ્રગ્સ)",
            r"(कूरियर|पार्सल|कस्टम|ड्रग्स)",
        ],
    ),
    (
        "Coercive urgent money transfer",
        "URGENT_MONEY_TRANSFER",
        "HIGH",
        "digital_arrest_explanation",
        [
            r"(transfer|send|pay).{0,30}(money|amount|rupees|rs|lakh|crore|immediately|right\s*now|urgently)",
            r"(પૈસા|રકમ|રૂપિયા).{0,30}(મોકલો|ટ્રાન્સફર|તરત|તાત્કાલિક)",
            r"(पैसे|रकम|रुपये).{0,30}(भेजो|भेजें|ट्रांसफर|तुरंत|फौरन)",
        ],
    ),
    (
        "KYC / Bank account suspension / Electricity disconnection",
        "UTILITY_KYC_PHISHING",
        "HIGH",
        "utility_kyc_explanation",
        [
            r"(kyc|pan\s*card|account\s*suspend|account\s*block|electricity|bijli|power\s*cut|disconnect)",
            r"(કેવાયસી|ખાતું\s*બંધ|વીજળી|લાઈટ\s*કપાઈ)",
            r"(केवाईसी|खाता\s*बंद|बिजली|बिल\s*अपडेट)",
            r"(bit\.ly|tinyurl\.com|http://|https://\S+\.(xyz|top|tk|info|click))",
        ],
    ),
    (
        "Fake investment return / Advance-fee loan offer",
        "INVESTMENT_OR_LOAN_SCAM",
        "MEDIUM",
        "investment_loan_explanation",
        [
            r"(double\s*money|guaranteed\s*return|processing\s*fee|instant\s*loan|zero\s*document)",
            r"(ડબલ\s*પૈસા|લોન\s*મંજૂર|પ્રોસેસિંગ\s*ફી)",
            r"(दोगुने\s*पैसे|प्रोसेसिंग\s*फीस|तुरंत\s*लोन)",
        ],
    ),
]


def extract_deterministic_rules(text: str, language: LanguageCode) -> RuleAssessment:
    """Evaluate text with deterministic fraud rules. High-risk rules cannot be overridden."""
    cleaned = text.strip()
    # A standalone safety reminder is not a request to disclose a secret.
    # Keep this intentionally narrow: additional context is still assessed normally.
    if language == "en" and re.fullmatch(
        r"(?:(?:my\s+(?:mother|father|family|friend)\s+told\s+me|please)\s+)?"
        r"(?:never(?:\s+to)?|do\s+not|don't)\s+(?:share|give|disclose)\s+"
        r"(?:(?:your|my|the|any)\s+)?(?:otp|pin|password)"
        r"(?:\s+(?:with|to)\s+(?:anyone|anybody|someone))?[.!\s]*",
        cleaned,
        re.IGNORECASE,
    ):
        return RuleAssessment(risk_level="LOW_UNCERTAIN", category="SAFETY_EDUCATION")
    if len(cleaned.split()) < 3 and not re.search(r"(otp|ઓટીપી|ओटीपी|ஓடிபி|ওটিপি|scam|police|પોલીસ|पुलिस)", cleaned, re.I):
        return RuleAssessment(
            risk_level="LOW_UNCERTAIN",
            category="NEEDS_CLARIFICATION",
            indicators=[],
            explanation_key="clarification_explanation",
            needs_clarification=True,
        )

    matched_indicators: list[ThreatIndicator] = []
    highest_risk: RiskLevel = "LOW_UNCERTAIN"
    primary_category = "GENERAL_INQUIRY"
    explanation_key = "uncertain_explanation"

    for label, category, risk, exp_key, patterns in RULE_PATTERNS:
        for pat in patterns:
            match = re.search(pat, cleaned, re.IGNORECASE)
            if match:
                snippet = match.group(0)[:120]
                matched_indicators.append(
                    ThreatIndicator(name=label, evidence=f"Matched phrase: '{snippet}'")
                )
                if risk == "HIGH":
                    if highest_risk != "HIGH":
                        highest_risk = "HIGH"
                        primary_category = category
                        explanation_key = exp_key
                elif risk == "MEDIUM" and highest_risk not in ("HIGH", "MEDIUM"):
                    highest_risk = "MEDIUM"
                    primary_category = category
                    explanation_key = exp_key
                break

    # Deduplicate indicators by name while preserving order
    seen: set[str] = set()
    unique_indicators: list[ThreatIndicator] = []
    for ind in matched_indicators:
        if ind.name not in seen:
            seen.add(ind.name)
            unique_indicators.append(ind)

    return RuleAssessment(
        risk_level=highest_risk,
        category=primary_category,
        indicators=unique_indicators,
        explanation_key=explanation_key,
        needs_clarification=False,
    )


def build_rule_fallback_payload(text: str, language: LanguageCode) -> dict:
    """Return a complete deterministic analysis dictionary when LLM is unavailable."""
    assessment = extract_deterministic_rules(text, language)
    explanation = (
        "Warning signs of fraud detected. Do not share OTPs, passwords, or send money over the phone."
        if assessment.risk_level == "HIGH"
        else "No strong threat detected, but always verify unfamiliar requests independently."
    )
    actions = (
        [
            "Disconnect the call or message immediately.",
            "Never share OTP, PIN, or banking passwords.",
            "Call 1930 Cybercrime Helpline or notify a family member.",
        ]
        if assessment.risk_level == "HIGH"
        else [
            "Never share OTPs or transfer money to unverified callers.",
            "Verify independently through official bank numbers.",
        ]
    )
    return {
        "risk_level": assessment.risk_level,
        "category": assessment.category,
        "indicators": assessment.indicators,
        "explanation": explanation,
        "recommended_actions": actions,
        "needs_clarification": assessment.needs_clarification,
        "model_assisted": False,
        "limitations": [
            "Analyzed using deterministic safety rules. Always verify financial or legal requests through official channels."
        ],
    }
