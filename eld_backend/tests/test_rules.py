"""Unit tests for deterministic multilingual scam rules and safety floor."""

import pytest
from app.services.rules import extract_deterministic_rules


def test_gujarati_digital_arrest_is_high():
    text = "મને કોઈનો ફોન આવ્યો હતો. તે કહે છે કે મારું આધાર કાર્ડ ગેરકાયદે કામમાં પકડાયું છે અને પોલીસ કેસ ન કરવા તરત પૈસા ટ્રાન્સફર કરો."
    res = extract_deterministic_rules(text, "gu")
    assert res.risk_level == "HIGH"
    assert res.category == "DIGITAL_ARREST" or res.category == "URGENT_MONEY_TRANSFER"
    assert len(res.indicators) >= 1


def test_hindi_bank_otp_is_high():
    text = "बैंक से कॉल आया है, वो बोल रहे हैं कि मेरा खाता ब्लॉक हो जाएगा, तुरंत अपना ओटीपी शेयर करो।"
    res = extract_deterministic_rules(text, "hi")
    assert res.risk_level == "HIGH"
    assert any("OTP" in i.name for i in res.indicators)


def test_english_courier_scam_is_high():
    text = "DHL courier called saying my parcel has illegal passports and drugs, and I must pay custom fine right now."
    res = extract_deterministic_rules(text, "en")
    assert res.risk_level == "HIGH"
    assert res.category == "COURIER_IMPERSONATION"


def test_remote_access_anydesk_is_high():
    text = "Caller told me to install AnyDesk app on my phone to get refund."
    res = extract_deterministic_rules(text, "en")
    assert res.risk_level == "HIGH"
    assert res.category == "REMOTE_ACCESS_SCAM"


def test_genuine_appointment_is_low_uncertain():
    text = "આવતીકાલે સવારે ૧૦ વાગ્યે ડૉ. શાહ સાથે તમારી રેગ્યુલર ચેકઅપ અપોઇન્ટમેન્ટ છે."
    res = extract_deterministic_rules(text, "gu")
    assert res.risk_level == "LOW_UNCERTAIN"
    assert not res.needs_clarification


def test_short_unclear_input_needs_clarification():
    res = extract_deterministic_rules("hello?", "en")
    assert res.risk_level == "LOW_UNCERTAIN"
    assert res.needs_clarification is True


@pytest.mark.parametrize("text", [
    "Never share your OTP with anyone.",
    "My mother told me never to share my OTP.",
    "Please do not give your PIN to anybody.",
])
def test_standalone_preventive_advice_is_not_classified_as_fraud(text):
    result = extract_deterministic_rules(text, "en")
    assert result.risk_level == "LOW_UNCERTAIN"
    assert result.category == "SAFETY_EDUCATION"


def test_advice_does_not_mask_a_separate_suspicious_request():
    result = extract_deterministic_rules(
        "Never share your OTP. A caller asked me for my OTP.", "en",
    )
    assert result.risk_level == "HIGH"
