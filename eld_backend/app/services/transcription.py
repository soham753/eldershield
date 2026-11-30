"""Groq Whisper STT service with truthful error handling (zero demo mock text)."""

from dataclasses import dataclass
import httpx
from deepgram import AsyncDeepgramClient
from groq import AsyncGroq
from app.core.config import get_settings
from app.core.logging import logger
from app.schemas.analysis import LanguageCode


@dataclass
class TranscriptionResult:
    transcript: str
    language: LanguageCode
    provider: str
    detected_language: LanguageCode | None = None


async def transcribe_audio_turn(
    audio_bytes: bytes,
    filename: str,
    language_hint: LanguageCode | None = None,
    auto_detect: bool = False,
) -> TranscriptionResult:
    """Transcribe a single bounded audio utterance via Groq Whisper with whisper-large-v3-turbo and whisper-large-v3 fallback."""
    settings = get_settings()
    hint: LanguageCode = language_hint if language_hint in ("gu", "hi", "en", "mr", "ta", "bn") else "gu"

    deepgram_failed = False
    if settings.is_deepgram_configured:
        try:
            async with httpx.AsyncClient(timeout=settings.deepgram_timeout_seconds) as client:
                deepgram = AsyncDeepgramClient(api_key=settings.deepgram_api_key.strip(), httpx_client=client, max_retries=0)
                response = await deepgram.listen.v1.media.transcribe_file(
                    request=audio_bytes, model=settings.deepgram_stt_model,
                    language="multi" if auto_detect else hint, smart_format=True,
                    language_hint=hint if auto_detect else None,
                )
                alternative = response.results.channels[0].alternatives[0]
                text = (alternative.transcript or "").strip()
                if text:
                    languages = alternative.languages or []
                    candidate = str(languages[0]).lower().split('-')[0] if languages else ''
                    # Nova multilingual can confuse Gujarati with Urdu. If the
                    # user selected Gujarati, recover using Gujarati-only STT
                    # rather than submitting a transcript in the wrong script.
                    arabic_script = any('\u0600' <= char <= '\u06ff' for char in text)
                    if auto_detect and hint == "gu" and (candidate == "ur" or arabic_script):
                        logger.info("Retrying speech transcription with the selected Gujarati language.")
                        retry = await deepgram.listen.v1.media.transcribe_file(
                            request=audio_bytes, model=settings.deepgram_stt_model,
                            language="gu", smart_format=True,
                        )
                        corrected = (retry.results.channels[0].alternatives[0].transcript or "").strip()
                        if not corrected or any('\u0600' <= char <= '\u06ff' for char in corrected):
                            return TranscriptionResult(transcript="", language=hint, provider="error")
                        return TranscriptionResult(transcript=corrected, language=hint, provider="deepgram:language-retry")
                    detected = candidate if candidate in ("gu", "hi", "en", "mr", "ta", "bn") else None
                    return TranscriptionResult(transcript=text, language=detected or hint, provider="deepgram", detected_language=detected)  # type: ignore[arg-type]
                return TranscriptionResult(transcript="", language=hint, provider="no_speech")
        except Exception as exc:
            deepgram_failed = True
            status = getattr(exc, "status_code", None) or getattr(getattr(exc, "response", None), "status_code", None)
            logger.warning("Deepgram transcription unavailable (%s, HTTP status %s); trying Whisper.", type(exc).__name__, status or "unknown")

    if not settings.is_groq_configured:
        return TranscriptionResult(
            transcript="",
            language=hint,
            provider="error" if deepgram_failed else "unconfigured",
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
            if not auto_detect and language_hint in ("gu", "hi", "en", "mr", "ta", "bn"):
                kwargs["language"] = language_hint

            result = await client.audio.transcriptions.create(**kwargs)
            text = (getattr(result, "text", None) or "").strip()
            detected_raw = str(getattr(result, "language", None) or "").lower().strip().split('-')[0]
            names = {"gujarati": "gu", "hindi": "hi", "english": "en", "marathi": "mr", "tamil": "ta", "bengali": "bn"}
            code = names.get(detected_raw, detected_raw)
            detected = code if code in ("gu", "hi", "en", "mr", "ta", "bn") else None
            if not text:
                continue
            return TranscriptionResult(
                transcript=text,
                language=detected or hint,  # type: ignore[arg-type]
                provider=f"groq:{model_name}",
                detected_language=detected if auto_detect else None,  # type: ignore[arg-type]
            )
        except Exception as exc:
            last_error = exc
            logger.warning("Groq Whisper model '%s' failed: %s", model_name, type(exc).__name__)
            continue

    if last_error:
        logger.error("All Whisper transcription attempts failed (%s).", type(last_error).__name__)

    return TranscriptionResult(
        transcript="",
        language=hint,
        provider="error",
    )
