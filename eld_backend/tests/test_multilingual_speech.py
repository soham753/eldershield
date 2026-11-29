import asyncio
import json
from types import SimpleNamespace

import httpx
import pytest
from langchain_core.messages import HumanMessage

from app.llm_section.nodes.specialist_nodes import (
    CompanionNode,
    EducationNode,
    EmergencyFamilyNode,
    HealthRoutineNode,
    MessageSimplifierNode,
    ScamAuditNode,
)
from app.llm_section.prompts.local_fallbacks import FALLBACKS
from app.services import deepgram_speech


@pytest.mark.parametrize("language", ["en", "gu", "hi", "mr", "ta", "bn"])
@pytest.mark.parametrize(("node", "key"), [
    (CompanionNode, "companion"),
    (EducationNode, "education"),
    (EmergencyFamilyNode, "emergency"),
    (HealthRoutineNode, "health"),
    (MessageSimplifierNode, "simplifier"),
    (ScamAuditNode, "scam_high"),
])
def test_specialist_no_provider_fallback_uses_selected_language(language, node, key):
    class NoProvider:
        def get_primary_and_fallbacks(self):
            return []

    state = {"language": language, "user_msg": "A caller asked for my OTP", "messages": [HumanMessage(content="A caller asked for my OTP")]}
    result = asyncio.run(node(NoProvider()).run(state))
    assert result["messages"][-1].content == FALLBACKS[language][key]


@pytest.mark.parametrize(("language", "model"), [
    ("en", "flux-haley-en"),
    ("gu", "flux-bhavna-gu"),
    ("hi", "flux-anjali-hi"),
    ("mr", "flux-pooja-mr"),
    ("ta", "flux-kavya-ta"),
    ("bn", "flux-afsana-bn"),
])
def test_deepgram_selects_language_voice_without_altering_text(monkeypatch, language, model):
    monkeypatch.setattr(deepgram_speech, "get_settings", lambda: SimpleNamespace(
        is_deepgram_configured=True, deepgram_api_key="test", deepgram_timeout_seconds=2,
    ))
    calls = []
    async def handler(request):
        calls.append(request)
        return httpx.Response(200, content=b"audio")
    client = httpx.AsyncClient
    monkeypatch.setattr(deepgram_speech.httpx, "AsyncClient", lambda **kwargs: client(transport=httpx.MockTransport(handler), **kwargs))
    spoken_text = FALLBACKS[language]["companion"]
    result = asyncio.run(deepgram_speech.synthesize_deepgram_speech(spoken_text, language))
    assert result == b"audio"
    assert calls[0].url.params["model"] == model
    assert json.loads(calls[0].content)["text"] == spoken_text


@pytest.mark.parametrize(("language", "model"), [
    ("en", "flux-meena-en"), ("gu", "flux-hetal-gu"), ("hi", "flux-ajay-hi"),
    ("mr", "flux-pratik-mr"), ("ta", "flux-gokul-ta"), ("bn", "flux-mamun-bn"),
])
def test_deepgram_alternate_voice_is_selected(monkeypatch, language, model):
    monkeypatch.setattr(deepgram_speech, "get_settings", lambda: SimpleNamespace(is_deepgram_configured=True, deepgram_api_key="test", deepgram_timeout_seconds=2))
    calls = []
    async def handler(request):
        calls.append(request)
        return httpx.Response(200, content=b"audio")
    client = httpx.AsyncClient
    monkeypatch.setattr(deepgram_speech.httpx, "AsyncClient", lambda **kwargs: client(transport=httpx.MockTransport(handler), **kwargs))
    assert asyncio.run(deepgram_speech.synthesize_deepgram_speech("Hello", language, "alternate")) == b"audio"
    assert calls[0].url.params["model"] == model
