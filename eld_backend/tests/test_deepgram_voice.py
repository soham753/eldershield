from types import SimpleNamespace
import asyncio

import httpx
from fastapi.testclient import TestClient

from app.main import app
from app.services import transcription
from app.services import deepgram_speech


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
    assert requests[0].url.params['language'] == 'gu'


def test_deepgram_auto_detects_language_without_using_hint_as_detection(monkeypatch):
    settings = SimpleNamespace(is_deepgram_configured=True, deepgram_api_key='test', deepgram_timeout_seconds=2, deepgram_stt_model='nova-3', is_groq_configured=False)
    monkeypatch.setattr(transcription, 'get_settings', lambda: settings)
    requests = []
    async def handler(request):
        requests.append(request)
        return httpx.Response(200, json={'results': {'channels': [{'alternatives': [{'transcript': 'hello', 'languages': ['en']}]}]}})
    original_client = httpx.AsyncClient
    monkeypatch.setattr(transcription.httpx, 'AsyncClient', lambda **kwargs: original_client(transport=httpx.MockTransport(handler), **kwargs))
    result = asyncio.run(transcription.transcribe_audio_turn(b'audio', 'sample.webm', 'gu', auto_detect=True))
    assert result.language == 'en' and result.detected_language == 'en'
    assert requests[0].url.params['language'] == 'multi'
    assert requests[0].url.params['language_hint'] == 'gu'


def test_auto_gujarati_retries_when_multilingual_returns_urdu(monkeypatch):
    settings = SimpleNamespace(is_deepgram_configured=True, deepgram_api_key='test', deepgram_timeout_seconds=2, deepgram_stt_model='nova-3', is_groq_configured=False)
    monkeypatch.setattr(transcription, 'get_settings', lambda: settings)
    requests = []
    async def handler(request):
        requests.append(request)
        alternative = {'transcript': 'ہیلو', 'languages': ['ur']} if len(requests) == 1 else {'transcript': 'નમસ્તે'}
        return httpx.Response(200, json={'results': {'channels': [{'alternatives': [alternative]}]}})
    original_client = httpx.AsyncClient
    monkeypatch.setattr(transcription.httpx, 'AsyncClient', lambda **kwargs: original_client(transport=httpx.MockTransport(handler), **kwargs))
    result = asyncio.run(transcription.transcribe_audio_turn(b'audio', 'sample.webm', 'gu', auto_detect=True))
    assert result.transcript == 'નમસ્તે' and result.language == 'gu'
    assert result.detected_language is None
    assert [request.url.params['language'] for request in requests] == ['multi', 'gu']


def test_transcription_falls_back_when_deepgram_fails(monkeypatch):
    settings = SimpleNamespace(is_deepgram_configured=True, deepgram_api_key='test', deepgram_timeout_seconds=2, deepgram_stt_model='nova-3', is_groq_configured=False)
    monkeypatch.setattr(transcription, 'get_settings', lambda: settings)
    async def handler(request):
        return httpx.Response(503)
    original_client = httpx.AsyncClient
    monkeypatch.setattr(transcription.httpx, 'AsyncClient', lambda **kwargs: original_client(transport=httpx.MockTransport(handler), **kwargs))
    result = asyncio.run(transcription.transcribe_audio_turn(b'audio', 'sample.webm', 'en'))
    assert result.transcript == '' and result.provider == 'error'


def test_groq_auto_detection_maps_language_names(monkeypatch):
    settings = SimpleNamespace(is_deepgram_configured=False, is_groq_configured=True, groq_api_key='test', groq_timeout_seconds=2, groq_stt_model='test', groq_stt_fallback_model='fallback')
    monkeypatch.setattr(transcription, 'get_settings', lambda: settings)
    async def create(**kwargs): return SimpleNamespace(text='test transcript', language='marathi')
    monkeypatch.setattr(transcription, 'AsyncGroq', lambda **kwargs: SimpleNamespace(audio=SimpleNamespace(transcriptions=SimpleNamespace(create=create))))
    result = asyncio.run(transcription.transcribe_audio_turn(b'audio', 'sample.webm', 'gu', auto_detect=True))
    assert result.language == 'mr' and result.detected_language == 'mr'


def test_deepgram_silence_is_not_provider_failure(monkeypatch):
    settings = SimpleNamespace(is_deepgram_configured=True, deepgram_api_key='test', deepgram_timeout_seconds=2, deepgram_stt_model='nova-3', is_groq_configured=False)
    monkeypatch.setattr(transcription, 'get_settings', lambda: settings)
    async def handler(request):
        return httpx.Response(200, json={'results': {'channels': [{'alternatives': [{'transcript': ''}]}]}})
    original_client = httpx.AsyncClient
    monkeypatch.setattr(transcription.httpx, 'AsyncClient', lambda **kwargs: original_client(transport=httpx.MockTransport(handler), **kwargs))
    result = asyncio.run(transcription.transcribe_audio_turn(b'audio', 'sample.webm', 'en'))
    assert result.provider == 'no_speech'


def test_voice_transcribe_reports_silence_separately(monkeypatch):
    async def silence(*args, **kwargs):
        return transcription.TranscriptionResult(transcript='', language='en', provider='no_speech')
    monkeypatch.setattr('app.api.voice.transcribe_audio_turn', silence)
    response = TestClient(app).post('/api/v1/voice/transcribe', files={'audio': ('turn.webm', b'audio', 'audio/webm')}, data={'language_hint': 'en'})
    assert response.status_code == 422
    assert 'No speech' in response.json()['detail']


def test_speech_endpoint_uses_deepgram_only(monkeypatch):
    async def deepgram(*args, **kwargs): return b'mp3'
    monkeypatch.setattr('app.api.voice.synthesize_deepgram_speech', deepgram)
    client = TestClient(app)
    response = client.post('/api/v1/voice/speak', json={'text': 'Hello', 'language': 'en'})
    assert response.content == b'mp3' and response.headers['content-type'] == 'audio/mpeg'
    assert response.headers['x-speech-provider'] == 'deepgram'
    async def unavailable(*args, **kwargs): return None
    monkeypatch.setattr('app.api.voice.synthesize_deepgram_speech', unavailable)
    response = client.post('/api/v1/voice/speak', json={'text': 'Hello', 'language': 'en'})
    assert response.status_code == 503
    assert 'browser speech' in response.json()['detail'].lower()


def test_speech_endpoint_forwards_and_validates_voice_choice(monkeypatch):
    observed = []
    async def deepgram(*args, **kwargs):
        observed.append(kwargs['voice_variant'])
        return b'mp3'
    monkeypatch.setattr('app.api.voice.synthesize_deepgram_speech', deepgram)
    client = TestClient(app)
    response = client.post('/api/v1/voice/speak', json={'text': 'Hello', 'language': 'en', 'voice_variant': 'alternate'})
    assert response.status_code == 200 and observed == ['alternate']
    assert client.post('/api/v1/voice/speak', json={'text': 'Hello', 'language': 'en', 'voice_variant': 'invalid'}).status_code == 422


def test_streaming_speech_forwards_audio_in_order(monkeypatch):
    async def fake_stream(text, language, variant):
        assert (text, language, variant) == ('Hello', 'en', 'alternate')
        yield b'\x01\x02'
        yield b'\x03\x04'
    monkeypatch.setattr('app.api.voice.stream_deepgram_speech', fake_stream)
    response = TestClient(app).post('/api/v1/voice/speak/stream', json={'text': 'Hello', 'language': 'en', 'voice_variant': 'alternate'})
    assert response.status_code == 200
    assert response.content == b'\x01\x02\x03\x04'
    assert response.headers['x-speech-provider'] == 'deepgram'


def test_streaming_speech_unavailable_before_first_chunk(monkeypatch):
    async def fake_stream(*args):
        raise RuntimeError('unavailable')
        yield b''
    monkeypatch.setattr('app.api.voice.stream_deepgram_speech', fake_stream)
    response = TestClient(app).post('/api/v1/voice/speak/stream', json={'text': 'Hello', 'language': 'en'})
    assert response.status_code == 503


def test_speech_timeout_falls_back_and_unavailable_is_truthful(monkeypatch):
    async def timed_out(*args, **kwargs):
        raise TimeoutError()

    monkeypatch.setattr('app.api.voice.synthesize_deepgram_speech', timed_out)
    client = TestClient(app)
    response = client.post('/api/v1/voice/speak', json={'text': 'Hello', 'language': 'en'})
    assert response.status_code == 503
    assert 'speech' in response.json()['detail'].lower()


def test_speech_uses_configured_deadline(monkeypatch):
    observed = []
    async def deepgram(*args, **kwargs): return b'mp3'
    async def wait_for(awaitable, timeout):
        observed.append(timeout)
        return await awaitable
    monkeypatch.setattr('app.api.voice.synthesize_deepgram_speech', deepgram)
    monkeypatch.setattr('app.api.voice.get_settings', lambda: SimpleNamespace(deepgram_tts_deadline_seconds=15))
    monkeypatch.setattr('app.api.voice.asyncio.wait_for', wait_for)
    response = TestClient(app).post('/api/v1/voice/speak', json={'text': 'Hello', 'language': 'en'})
    assert response.status_code == 200
    assert observed == [15]


def test_deepgram_speech_retries_transient_provider_error(monkeypatch):
    settings = SimpleNamespace(is_deepgram_configured=True, deepgram_api_key='test', deepgram_timeout_seconds=2)
    monkeypatch.setattr(deepgram_speech, 'get_settings', lambda: settings)
    calls = []
    async def handler(request):
        calls.append(request)
        return httpx.Response(503) if len(calls) == 1 else httpx.Response(200, content=b'mp3')
    original_client = httpx.AsyncClient
    monkeypatch.setattr(deepgram_speech.httpx, 'AsyncClient', lambda **kwargs: original_client(transport=httpx.MockTransport(handler), **kwargs))
    assert asyncio.run(deepgram_speech.synthesize_deepgram_speech('નમસ્તે', 'gu')) == b'mp3'
    assert len(calls) == 2
    assert 'encoding' not in calls[-1].url.params
    assert 'container' not in calls[-1].url.params


def test_deepgram_speech_does_not_retry_invalid_credentials(monkeypatch):
    settings = SimpleNamespace(is_deepgram_configured=True, deepgram_api_key='test', deepgram_timeout_seconds=2)
    monkeypatch.setattr(deepgram_speech, 'get_settings', lambda: settings)
    calls = []
    async def handler(request):
        calls.append(request)
        return httpx.Response(401)
    original_client = httpx.AsyncClient
    monkeypatch.setattr(deepgram_speech.httpx, 'AsyncClient', lambda **kwargs: original_client(transport=httpx.MockTransport(handler), **kwargs))
    assert asyncio.run(deepgram_speech.synthesize_deepgram_speech('Hello', 'en')) is None
    assert len(calls) == 1


def test_speech_provider_header_is_readable_cross_origin(monkeypatch):
    async def deepgram(*args, **kwargs):
        return b'mp3'

    monkeypatch.setattr('app.api.voice.synthesize_deepgram_speech', deepgram)
    response = TestClient(app).post('/api/v1/voice/speak', json={'text': 'Hello', 'language': 'en'}, headers={'Origin': 'http://localhost:5173'})
    assert response.status_code == 200
    assert 'X-Speech-Provider'.lower() in response.headers['access-control-expose-headers'].lower()
