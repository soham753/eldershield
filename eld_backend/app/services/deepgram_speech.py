"""Deepgram Flux speech synthesis with language-matched voices."""

import httpx
from app.core.config import get_settings
from app.core.logging import logger

VOICES = {"en": "flux-haley-en", "gu": "flux-bhavna-gu", "hi": "flux-anjali-hi", "mr": "flux-pooja-mr", "ta": "flux-kavya-ta", "bn": "flux-afsana-bn"}


async def synthesize_deepgram_speech(text: str, language: str) -> bytes | None:
    settings = get_settings()
    if not settings.is_deepgram_configured:
        return None
    try:
        async with httpx.AsyncClient(timeout=settings.deepgram_timeout_seconds) as client:
            response = await client.post("https://api.deepgram.com/v2/speak", params={"model": VOICES.get(language, VOICES["en"])}, headers={"Authorization": f"Token {settings.deepgram_api_key.strip()}"}, json={"text": text})
            response.raise_for_status()
            return response.content or None
    except Exception as exc:
        logger.warning("Deepgram speech unavailable (%s); trying Gemini.", type(exc).__name__)
        return None
