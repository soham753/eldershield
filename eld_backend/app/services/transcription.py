"""Groq Whisper STT service with truthful error handling (zero demo mock text)."""

from dataclasses import dataclass
import httpx
from groq import AsyncGroq
from app.core.config import get_settings
from app.core.logging import logger
from app.schemas.analysis import LanguageCode


@dataclass
class TranscriptionResult:
    transcript: str
    language: LanguageCode
    provider: str


async def transcribe_audio_turn(
    audio_bytes: bytes,
    filename: str,
    language_hint: LanguageCode | None = None,
) -> TranscriptionResult:
    """Transcribe a single bounded audio utterance via Groq Whisper with whisper-large-v3-turbo and whisper-large-v3 fallback."""
    settings = get_settings()
    hint: LanguageCode = language_hint if language_hint in ("gu", "hi", "en", "mr", "ta", "bn") else "gu"

    if settings.is_deepgram_configured:
        try:
            async with httpx.AsyncClient(timeout=settings.deepgram_timeout_seconds) as client:
                response = await client.post(
                    "https://api.deepgram.com/v1/listen",
                    params={"model": settings.deepgram_stt_model, "language": "multi", "language_hint": hint, "smart_format": "true"},
                    headers={"Authorization": f"Token {settings.deepgram_api_key.strip()}", "Content-Type": "application/octet-stream"},
                    content=audio_bytes,
                )
                response.raise_for_status()
                alternative = response.json()["results"]["channels"][0]["alternatives"][0]
                text = (alternative.get("transcript") or "").strip()
                if text:
                    return TranscriptionResult(transcript=text, language=hint, provider="deepgram")
        except Exception as exc:
            logger.warning("Deepgram transcription unavailable (%s); trying Whisper.", type(exc).__name__)

    if not settings.is_groq_configured:
        return TranscriptionResult(
            transcript="",
            language=hint,
            provider="unconfigured",
        )

    client = AsyncGroq(
        api_key=settings.groq_api_key,
        timeout=settings.groq_timeout_seconds,
    )

    models_to_try = [
        settings.groq_stt_model or "whisper-large-v3-turbo",
        settings.groq_stt_fallback_model or "whisper-large-v3",
    ]

    last_error: Exception | None = None
    for model_name in models_to_try:
        try:
            kwargs: dict = {
                "file": (filename or "utterance.webm", audio_bytes),
                "model": model_name,
                "response_format": "verbose_json",
            }
            if language_hint in ("gu", "hi", "en", "mr", "ta", "bn"):
                kwargs["language"] = language_hint

            result = await client.audio.transcriptions.create(**kwargs)
            text = (getattr(result, "text", None) or "").strip()
            detected_raw = (getattr(result, "language", None) or hint).lower()
            detected: LanguageCode = (
                detected_raw[:2] if detected_raw[:2] in ("gu", "hi", "en", "mr", "ta", "bn") else hint  # type: ignore[assignment]
            )
            if not text:
                continue
            return TranscriptionResult(
                transcript=text,
                language=detected,
                provider=f"groq:{model_name}",
            )
        except Exception as exc:
            last_error = exc
            logger.warning("Groq Whisper model '%s' failed: %s", model_name, type(exc).__name__)
            continue

    if last_error:
        logger.error("All Whisper transcription attempts failed: %s", last_error)

    return TranscriptionResult(
        transcript="",
        language=hint,
        provider="error",
    )
