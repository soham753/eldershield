"""Gemini Neural Speech Synthesis (TTS) service converting text to high-fidelity WAV audio."""

import base64
import struct
import httpx
from app.core.config import get_settings
from app.core.logging import logger


def pcm_to_wav(
    pcm_bytes: bytes,
    sample_rate: int = 24000,
    channels: int = 1,
    bits_per_sample: int = 16,
) -> bytes:
    """Wrap raw 16-bit linear PCM audio in a standard 44-byte RIFF/WAVE header."""
    byte_rate = sample_rate * channels * (bits_per_sample // 8)
    block_align = channels * (bits_per_sample // 8)
    data_size = len(pcm_bytes)
    chunk_size = 36 + data_size
    header = struct.pack(
        "<4sI4s4sIHHIIHH4sI",
        b"RIFF",
        chunk_size,
        b"WAVE",
        b"fmt ",
        16,
        1,
        channels,
        sample_rate,
        byte_rate,
        block_align,
        bits_per_sample,
        b"data",
        data_size,
    )
    return header + pcm_bytes


VOICE_PRESETS = {
    "gu": "Puck",
    "hi": "Puck",
    "en": "Puck",
    "mr": "Puck",
    "ta": "Puck",
    "bn": "Puck",
}


async def synthesize_gemini_speech(
    text: str,
    language: str = "en",
) -> bytes | None:
    """Synthesize speech audio using Google Gemini TTS models (gemini-2.5-flash-preview-tts / gemini-3.8-flash-tts)."""
    settings = get_settings()
    if not settings.is_gemini_configured:
        logger.warning("Gemini API key is not configured; cannot synthesize speech.")
        return None

    voice_name = VOICE_PRESETS.get(language, "Puck")
    payload = {
        "contents": [{"parts": [{"text": text[:1500]}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {
                "voiceConfig": {
                    "prebuiltVoiceConfig": {
                        "voiceName": voice_name,
                    }
                }
            },
        },
    }

    models_to_try = [
        settings.gemini_tts_model or "gemini-2.5-flash-preview-tts",
        settings.gemini_tts_fallback_model or "gemini-3.8-flash-tts",
    ]

    async with httpx.AsyncClient(timeout=settings.gemini_timeout_seconds) as client:
        for model_id in models_to_try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_id}:generateContent"
            try:
                res = await client.post(
                    url,
                    params={"key": settings.gemini_api_key.strip()},
                    json=payload,
                )
                if res.status_code != 200:
                    logger.warning("Gemini TTS model '%s' returned status %d: %s", model_id, res.status_code, res.text[:200])
                    continue

                data = res.json()
                part = (
                    data.get("candidates", [{}])[0]
                    .get("content", {})
                    .get("parts", [{}])[0]
                )
                inline = part.get("inlineData", {})
                b64_data = inline.get("data")
                if not b64_data:
                    continue

                pcm_raw = base64.b64decode(b64_data)
                return pcm_to_wav(pcm_raw, sample_rate=24000)
            except Exception as exc:
                logger.warning("Gemini TTS model '%s' request failed: %s", model_id, type(exc).__name__)
                continue

    return None
