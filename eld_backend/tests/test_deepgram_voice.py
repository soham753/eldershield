from types import SimpleNamespace
import asyncio

import httpx
from fastapi.testclient import TestClient

from app.main import app
from app.services import transcription


def test_deepgram_transcribes_selected_language(monkeypatch):
    settings = SimpleNamespace(is_deepgram_configured=True, deepgram_api_key='test', deepgram_timeout_seconds=2, deepgram_stt_model='nova-3', is_groq_configured=False)
    monkeypatch.setattr(transcription, 'get_settings', lambda: settings)
    requests = []
    async def handler(request):
        requests.append(request)
        return httpx.Response(200, json={'results': {'channels': [{'alternatives': [{'transcript': 'નમસ્તે'}]}]}})
    original_client = httpx.AsyncClient
    monkeypatch.setattr(transcription.httpx, 'AsyncClient', lambda **kwargs: original_client(transport=httpx.MockTransport(handler), **kwargs))
    result = asyncio.run(transcription.transcribe_audio_turn(b'audio', 'sample.webm', 'gu'))
    assert result.provider == 'deepgram' and result.transcript == 'નમસ્તે'
    assert requests[0].url.params['language_hint'] == 'gu'


def test_transcription_falls_back_when_deepgram_fails(monkeypatch):
    settings = SimpleNamespace(is_deepgram_configured=True, deepgram_api_key='test', deepgram_timeout_seconds=2, deepgram_stt_model='nova-3', is_groq_configured=False)
    monkeypatch.setattr(transcription, 'get_settings', lambda: settings)
    async def handler(request):
        return httpx.Response(503)
    original_client = httpx.AsyncClient
    monkeypatch.setattr(transcription.httpx, 'AsyncClient', lambda **kwargs: original_client(transport=httpx.MockTransport(handler), **kwargs))
    result = asyncio.run(transcription.transcribe_audio_turn(b'audio', 'sample.webm', 'en'))
    assert result.transcript == '' and result.provider == 'unconfigured'


def test_speech_endpoint_prefers_deepgram_and_falls_back(monkeypatch):
    async def deepgram(*args, **kwargs): return b'mp3'
    async def gemini(*args, **kwargs): return b'RIFFdemo'
    monkeypatch.setattr('app.api.voice.synthesize_deepgram_speech', deepgram)
    monkeypatch.setattr('app.api.voice.synthesize_gemini_speech', gemini)
    client = TestClient(app)
    response = client.post('/api/v1/voice/speak', json={'text': 'Hello', 'language': 'en'})
    assert response.content == b'mp3' and response.headers['content-type'] == 'audio/mpeg'
    async def unavailable(*args, **kwargs): return None
    monkeypatch.setattr('app.api.voice.synthesize_deepgram_speech', unavailable)
    response = client.post('/api/v1/voice/speak', json={'text': 'Hello', 'language': 'en'})
    assert response.content == b'RIFFdemo' and response.headers['content-type'] == 'audio/wav'
