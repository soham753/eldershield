"""Voice turn endpoint: bounded audio upload -> Whisper STT -> LangGraph analysis (zero audio retention)."""

import asyncio
import time
from typing import Literal
from fastapi import APIRouter, File, Form, HTTPException, Request, Response, UploadFile
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from app.core.config import get_settings
from app.core.logging import logger
from app.graph.workflow import run_scam_analysis
from app.repositories.scam_checks import ScamChecksRepository
from app.schemas.analysis import LanguageCode, ScamAnalysisResult
from app.schemas.voice import VoiceTurnResponse
from app.services.deepgram_speech import synthesize_deepgram_speech, stream_deepgram_speech
from app.services.transcription import transcribe_audio_turn

router = APIRouter(tags=["voice"])

ALLOWED_AUDIO_PREFIXES = ("audio/", "video/webm", "application/octet-stream")


@router.post("/voice/transcribe")
async def transcribe(audio: UploadFile = File(...), language_hint: LanguageCode | None = Form(default=None), auto_detect: bool = Form(default=False)) -> dict:
    if not any((audio.content_type or "audio/webm").lower().startswith(p) for p in ALLOWED_AUDIO_PREFIXES):
        raise HTTPException(status_code=400, detail="Unsupported audio media type.")
    audio_bytes = await audio.read(get_settings().max_audio_bytes + 1)
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio payload.")
    if len(audio_bytes) > get_settings().max_audio_bytes:
        raise HTTPException(status_code=413, detail="Audio utterance exceeds 10 MB limit.")
    if auto_detect:
        result = await transcribe_audio_turn(audio_bytes, audio.filename or "utterance.webm", language_hint, auto_detect=True)
    else:
        result = await transcribe_audio_turn(audio_bytes, audio.filename or "utterance.webm", language_hint)
    if not result.transcript:
        if result.provider == "no_speech":
            raise HTTPException(status_code=422, detail="No speech was detected. Please try again.")
        if result.provider == "unconfigured":
            raise HTTPException(status_code=503, detail="Speech transcription API key is not set.")
        raise HTTPException(status_code=503, detail="Speech transcription is unavailable.")
    return {"transcript": result.transcript, "language": result.language, "detected_language": result.detected_language, "provider": result.provider}


@router.post("/voice/turn", response_model=VoiceTurnResponse)
async def voice_turn(
    request: Request,
    audio: UploadFile = File(...),
    language_hint: LanguageCode | None = Form(default=None),
    session_id: str | None = Form(default=None),
    save_history: bool = Form(default=True),
) -> VoiceTurnResponse:
    started = time.perf_counter()
    settings = get_settings()

    content_type = (audio.content_type or "audio/webm").lower()
    if not any(content_type.startswith(p) for p in ALLOWED_AUDIO_PREFIXES):
        raise HTTPException(status_code=400, detail="Unsupported audio media type.")

    audio_bytes = await audio.read(settings.max_audio_bytes + 1)
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio payload.")
    if len(audio_bytes) > settings.max_audio_bytes:
        raise HTTPException(status_code=413, detail="Audio utterance exceeds 10 MB limit.")

    stt = await transcribe_audio_turn(
        audio_bytes=audio_bytes,
        filename=audio.filename or "utterance.webm",
        language_hint=language_hint,
    )
    # Explicitly drop reference to raw audio bytes; never stored or logged
    del audio_bytes

    if not stt.transcript.strip():
        if stt.provider == "no_speech":
            raise HTTPException(status_code=422, detail="No speech was detected. Please try again.")
        raise HTTPException(status_code=503, detail="Speech transcription is unavailable. Try browser speech recognition or type your message.")

    state = await run_scam_analysis(
        text=stt.transcript,
        language_hint=stt.language,
        session_id=session_id,
    )

    result = VoiceTurnResponse(
        transcript=stt.transcript,
        language=state.get("language", stt.language),
        risk_level=state["risk_level"],
        category=state["category"],
        indicators=state.get("indicators", []),
        explanation=state["explanation"],
        recommended_actions=state.get("recommended_actions", []),
        model_assisted=bool(state.get("model_assisted", False)),
        needs_clarification=bool(state.get("needs_clarification", False)),
        limitations=state.get("limitations", []),
        demo_mode=not settings.is_ai_configured,
        stt_provider=stt.provider,
        latency_ms=int((time.perf_counter() - started) * 1000),
    )

    if save_history:
        db = getattr(request.app.state, "db", None)
        repo = ScamChecksRepository(db)
        result.history_id = await repo.save_check(
            result=ScamAnalysisResult(**result.model_dump()),
            input_mode="voice",
            session_id=session_id,
        )

    return result


class SpeakRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=1500)
    language: LanguageCode = "en"
    voice_variant: Literal["default", "alternate"] = "default"


@router.post("/voice/speak/stream")
async def voice_speak_stream(payload: SpeakRequest) -> StreamingResponse:
    """Stream one Deepgram turn as mono 24 kHz signed 16-bit PCM."""
    stream = stream_deepgram_speech(payload.text, payload.language, payload.voice_variant)
    try:
        first = await asyncio.wait_for(anext(stream), timeout=get_settings().deepgram_tts_deadline_seconds)
    except Exception as exc:
        await stream.aclose()
        logger.warning("Deepgram streaming speech could not start (%s).", type(exc).__name__)
        raise HTTPException(status_code=503, detail="Streaming speech is unavailable.") from None

    async def audio_stream():
        try:
            yield first
            async with asyncio.timeout(45):
                async for chunk in stream:
                    yield chunk
        finally:
            await stream.aclose()

    return StreamingResponse(audio_stream(), media_type="application/octet-stream", headers={"X-Speech-Provider": "deepgram", "Cache-Control": "no-store"})


@router.post("/voice/speak")
async def voice_speak(payload: SpeakRequest) -> Response:
    """Generate cloud speech with Deepgram; clients may use browser fallback."""
    try:
        audio = await asyncio.wait_for(
            synthesize_deepgram_speech(text=payload.text, language=payload.language, voice_variant=payload.voice_variant),
            timeout=get_settings().deepgram_tts_deadline_seconds,
        )
    except TimeoutError:
        logger.warning("Deepgram speech timed out; browser fallback may be used.")
        audio = None
    if audio:
        return Response(content=audio, media_type="audio/mpeg", headers={"X-Speech-Provider": "deepgram"})
    detail = (
        "Deepgram speech is unavailable. Try again or use browser speech."
        if get_settings().is_deepgram_configured
        else "Deepgram speech is not configured. Use browser speech if supported."
    )
    raise HTTPException(status_code=503, detail=detail)
