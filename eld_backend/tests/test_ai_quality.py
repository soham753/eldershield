import asyncio
import json
import pytest

from langchain_core.messages import AIMessage, ToolMessage

from app.graph.nodes import generate_guidance
from app.llm_section.graph.graph import _route_after_specialist, _route_back_after_tools, _run_tools_node
from app.llm_section.nodes.router_node import _heuristic_route
from app.repositories.appointments import AppointmentsRepository
from app.repositories.medicines import MedicinesRepository
from app.llm_section.nodes.specialist_nodes import _stream_with_fallback
from app.llm_section.prompts.agent_prompts import get_companion_prompt, get_health_routine_prompt, get_scam_audit_prompt
from app.services.llm import SYSTEM_PROMPT, CHAT_SYSTEM_PROMPT


def test_spoken_guidance_keeps_critical_details_and_safety_in_specialist_and_json_prompts():
    prompts = [get_companion_prompt('gu', ''), get_health_routine_prompt('gu', ''), get_scam_audit_prompt('gu', '', ''), SYSTEM_PROMPT, CHAT_SYSTEM_PROMPT]
    for prompt in prompts:
        assert 'text-to-speech' in prompt
        assert 'medicine doses' in prompt and '1930' in prompt
        assert 'Never claim' in prompt
    assert 'preserve the required JSON structure' in SYSTEM_PROMPT
    assert 'preserve the required JSON structure' in CHAT_SYSTEM_PROMPT


def test_high_risk_rule_cannot_be_explained_as_safe():
    result = asyncio.run(generate_guidance({"risk_level": "HIGH", "llm_risk_level": "LOW_UNCERTAIN", "model_assisted": True, "llm_explanation": "This is safe.", "llm_actions": ["Send money"], "needs_clarification": True}))
    assert 'safe' not in result['explanation'].lower()
    assert 'Send money' not in result['recommended_actions']
    assert any('OTP' in action for action in result['recommended_actions'])


@pytest.mark.parametrize(('language', 'script'), [('gu', 'છેતરપિંડી'), ('hi', 'धोखाधड़ी'), ('mr', 'फसवणुकीची'), ('ta', 'மோசடிக்கான'), ('bn', 'প্রতারণার')])
def test_rule_fallback_speaks_selected_language(language, script):
    result = asyncio.run(generate_guidance({'language': language, 'risk_level': 'HIGH', 'model_assisted': False}))
    assert script in result['explanation']
    assert len(result['recommended_actions']) == 3


def test_education_question_and_real_scam_route_differently():
    assert _heuristic_route('What is a digital arrest scam?', 'en') == 'education_node'
    assert _heuristic_route('Police called me and asked me for money', 'en') == 'scam_audit_node'
    assert _heuristic_route('I already shared my OTP and lost money', 'en') == 'emergency_family_node'


def test_transfer_returns_tool_message_before_specialist():
    message = AIMessage(content='', tool_calls=[{'name': 'transfer_to_scam_audit', 'args': {'reason': 'OTP requested'}, 'id': 'transfer-1', 'type': 'tool_call'}])
    assert _route_after_specialist({'messages': [message]}) == 'tools'
    result = asyncio.run(_run_tools_node({'messages': [message], 'db': None}))
    assert isinstance(result['messages'][0], ToolMessage)
    assert result['messages'][0].tool_call_id == 'transfer-1'
    assert _route_back_after_tools({'messages': [message, *result['messages']]}) == 'scam_audit_node'


def test_ai_care_tools_use_app_repositories(tmp_path):
    from app.repositories.local_database import LocalDatabase
    db = LocalDatabase(tmp_path / 'test.sqlite3')
    async def run():
        message = AIMessage(content='', tool_calls=[
            {'name': 'log_medicine_taken', 'args': {'medicine_name': 'Regression medicine', 'slot': 'morning'}, 'id': 'med-1', 'type': 'tool_call'},
            {'name': 'schedule_doctor_appointment', 'args': {'doctor_name': 'Regression doctor', 'appointment_time': '2030-01-01T10:00:00+05:30'}, 'id': 'appt-1', 'type': 'tool_call'},
        ])
        output = await _run_tools_node({'messages': [message], 'db': db})
        assert all(json.loads(m.content)['status'] == 'success' for m in output['messages'])
        assert any(s.is_taken and 'Regression medicine' in s.medicines for s in (await MedicinesRepository(db).get_daily_routine()).slots)
        assert any(a.doctor_name == 'Regression doctor' for a in await AppointmentsRepository(db).list_appointments())
    asyncio.run(run())


def test_auth_failure_skips_other_models_from_same_provider():
    calls = []

    class AuthError(Exception):
        status_code = 401

    class Model:
        def __init__(self, name, fail=False):
            self.name, self.fail = name, fail

        async def astream(self, messages):
            calls.append(self.name)
            if self.fail:
                raise AuthError()
            yield AIMessage(content="fallback works")

    class Provider:
        def get_primary_and_fallbacks(self):
            return [("groq:first", Model("first", True)), ("groq:second", Model("second")), ("gemini", Model("gemini"))]

    result, provider = asyncio.run(_stream_with_fallback(Provider(), [], bind_tools=False))
    assert result.content == "fallback works"
    assert provider == "gemini"
    assert calls == ["first", "gemini"]
