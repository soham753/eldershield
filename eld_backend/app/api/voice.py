"""Voice turn endpoint: bounded audio upload -> Whisper STT -> LangGraph analysis (zero audio retention)."""

import time
from fastapi import APIRouter, File, Form, HTTPException, Request, Response, UploadFile
from pydantic import BaseModel, Field
from app.core.config import get_settings
from app.graph.workflow import run_scam_analysis
from app.repositories.scam_checks import ScamChecksRepository
from app.schemas.analysis import LanguageCode, ScamAnalysisResult
from app.schemas.voice import VoiceTurnResponse
from app.services.speech import synthesize_gemini_speech
from app.services.deepgram_speech import synthesize_deepgram_speech
from app.services.transcription import transcribe_audio_turn

router = APIRouter(tags=["voice"])

ALLOWED_AUDIO_PREFIXES = ("audio/", "video/webm", "application/octet-stream")


@router.post("/voice/transcribe")
async def transcribe(audio: UploadFile = File(...), language_hint: LanguageCode | None = Form(default=None)) -> dict:
    if not any((audio.content_type or "audio/webm").lower().startswith(p) for p in ALLOWED_AUDIO_PREFIXES):
        raise HTTPException(status_code=400, detail="Unsupported audio media type.")
    audio_bytes = await audio.read(get_settings().max_audio_bytes + 1)
    if not audio_bytes:
        raise HTTPException(status_code=400, detail="Empty audio payload.")
    if len(audio_bytes) > get_settings().max_audio_bytes:
        raise HTTPException(status_code=413, detail="Audio utterance exceeds 10 MB limit.")
    result = await transcribe_audio_turn(audio_bytes, audio.filename or "utterance.webm", language_hint)
    if not result.transcript:
        raise HTTPException(status_code=503, detail="Speech transcription is unavailable.")
    return {"transcript": result.transcript, "language": result.language, "provider": result.provider}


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

    audio_bytes = await audio.read()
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


@router.post("/voice/speak")
async def voice_speak(payload: SpeakRequest) -> Response:
    """Generate spoken WAV audio using Google Gemini Neural TTS models."""
    audio = await synthesize_deepgram_speech(text=payload.text, language=payload.language)
    if audio:
        return Response(content=audio, media_type="audio/mpeg", headers={"X-Speech-Provider": "deepgram"})
    wav_bytes = await synthesize_gemini_speech(text=payload.text, language=payload.language)
    if not wav_bytes:
        raise HTTPException(
            status_code=503,
            detail="Gemini speech synthesis is currently unavailable or unconfigured.",
        )
    return Response(
        content=wav_bytes,
        media_type="audio/wav",
        headers={"Content-Disposition": 'inline; filename="kavach_speech.wav"'},
    )
