"""Deepgram Flux speech synthesis with language-matched voices."""

import asyncio
import httpx
from deepgram import AsyncDeepgramClient
from deepgram.speak.v2 import SpeakV2Speak, SpeakV2SpeechMetadata, SpeakV2Error
from app.core.config import get_settings
from app.core.logging import logger

VOICES = {"en": "flux-haley-en", "gu": "flux-bhavna-gu", "hi": "flux-anjali-hi", "mr": "flux-pooja-mr", "ta": "flux-kavya-ta", "bn": "flux-afsana-bn"}
ALTERNATE_VOICES = {"en": "flux-meena-en", "gu": "flux-hetal-gu", "hi": "flux-ajay-hi", "mr": "flux-pratik-mr", "ta": "flux-gokul-ta", "bn": "flux-mamun-bn"}
SAFE_ERROR_CODES = {"UNSUPPORTED_AUDIO_FORMAT", "INVALID_MODEL", "INVALID_API_KEY", "INSUFFICIENT_PERMISSIONS", "INSUFFICIENT_CREDITS", "RATE_LIMIT_EXCEEDED"}


async def stream_deepgram_speech(text: str, language: str, voice_variant: str = "default"):
    """Yield mono 24 kHz signed PCM frames from a single Flux TTS turn."""
    settings = get_settings()
    model = (ALTERNATE_VOICES if voice_variant == "alternate" else VOICES).get(language)
    if not settings.is_deepgram_configured or not model:
        raise RuntimeError("Deepgram speech is not configured")
    async with httpx.AsyncClient(timeout=settings.deepgram_timeout_seconds) as client:
        deepgram = AsyncDeepgramClient(api_key=settings.deepgram_api_key.strip(), httpx_client=client, max_retries=0)
        async with deepgram.speak.v2.connect(model=model, encoding="linear16", sample_rate="24000") as socket:
            await socket.send_speak(SpeakV2Speak(text=text))
            await socket.send_flush()
            async for message in socket:
                if isinstance(message, bytes):
                    if message:
                        yield message
                elif isinstance(message, SpeakV2SpeechMetadata):
                    return
                elif isinstance(message, SpeakV2Error):
                    raise RuntimeError("Deepgram streaming speech failed")
            raise RuntimeError("Deepgram speech stream ended before completion")


async def synthesize_deepgram_speech(text: str, language: str, voice_variant: str = "default") -> bytes | None:
    settings = get_settings()
    if not settings.is_deepgram_configured:
        return None
    async with httpx.AsyncClient(timeout=settings.deepgram_timeout_seconds) as client:
        for attempt in range(2):
            try:
                model = (ALTERNATE_VOICES if voice_variant == "alternate" else VOICES).get(language)
                if not model:
                    return None
                deepgram = AsyncDeepgramClient(api_key=settings.deepgram_api_key.strip(), httpx_client=client, max_retries=0)
                # Flux batch defaults to MP3. Explicitly combining mp3 with
                # container=none is rejected as UNSUPPORTED_AUDIO_FORMAT.
                chunks = [chunk async for chunk in deepgram.speak.v2.audio.generate(model=model, text=text)]
                return b"".join(chunks) or None
            except Exception as exc:
                status = getattr(exc, "status_code", None) or getattr(getattr(exc, "response", None), "status_code", None)
                body = getattr(exc, "body", None)
                code = body.get("err_code", body.get("code")) if isinstance(body, dict) else None
                safe_code = code if isinstance(code, str) and code in SAFE_ERROR_CODES else "unclassified"
                logger.warning("Deepgram speech failed (HTTP status %s, code %s, language %s).", status or "unknown", safe_code, language)
                retryable = isinstance(exc, httpx.RequestError) or status == 429 or (isinstance(status, int) and status >= 500)
            if not retryable or attempt == 1:
                break
            await asyncio.sleep(0.25)
    return None
