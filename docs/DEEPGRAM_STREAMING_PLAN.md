# Deepgram streaming plan for ElderShield

Reviewed 29 November 2026. Streaming TTS has been implemented: the backend proxies Deepgram Flux audio and the frontend schedules PCM frames with batch/browser fallback. A short Gujarati backend request returned streaming audio successfully; browser playback and latency improvement still need manual measurement. Streaming STT and partial LLM-response speech remain planned.

## Current flow and bottlenecks

1. Browser speech recognition supplies the live transcript. A recording is kept for cloud fallback; the backend sends that recording to Deepgram only if the browser produced no text. Cloud STT currently begins after recording stops.
2. Chat text arrives incrementally, but `CheckPage.tsx` normally waits until the response metadata is received before starting speech.
3. `useSpeechSynthesis.ts` divides long replies into segments. It now tries streamed Flux TTS and plays PCM frames as they arrive; if streaming fails before playback it falls back to the batch REST path, then browser synthesis. The batch path collects a complete Blob before playback.
4. A Unicode-safe, 99-character Gujarati batch request previously completed in 7.4 seconds through the backend. This is one observation, not a performance guarantee or a streaming benchmark.

## Deepgram capabilities and language choices

- Nova-3 supports real-time streaming STT through the `/v1/listen` WebSocket. The model catalog lists all six selected languages. Prefer the selected language first; evaluate `language=multi` with hints separately for mixed-language speech.
- Flux TTS supports real-time output through the `/v2/speak` WebSocket and the same Flux voice catalog as batch. English, Hindi, Gujarati, Marathi, Tamil and Bengali voices are listed. Gujarati, Marathi, Tamil and Bengali are early access and lack automatic number/date normalization; do not claim medication, time or number pronunciation is safe without native-speaker testing.
- Deepgram Flux **STT** is a separate model and endpoint from Flux **TTS**. Its multilingual STT list does not cover all six ElderShield languages, so use Nova-3 for a consistent six-language streaming STT prototype.
- WebSocket TTS returns raw audio such as `linear16`, `mulaw` or `alaw`; the existing MP3 Blob playback cannot simply consume raw frames as if they were MP3.

## Phase 1 — measure the baseline

- Add privacy-safe timestamps for microphone start, user stop, interim/final transcript, chat first token, chat completion, TTS request, first audio byte and audible playback. Do not log audio, transcript content or credentials.
- Measure at least 20 representative turns per language on a local machine and constrained network. Record median and 95th percentile separately for browser STT, cloud fallback, chat and TTS. Capture errors and provider/voice, with no personal content.
- Compare current batch with a prototype against the same prompts and setup. The goal is lower measured time to first audible response without increased missing, repeated or inaccurate speech; choose numerical targets only after measuring.

## Phase 2 — stream TTS first

1. Add a backend streaming endpoint, isolated from the existing `/api/v1/voice/speak`. Use the async SDK `speak.v2` connection, selecting only allowed voices for the requested language and saved preference. Keep the permanent Deepgram key on the backend.
2. Start with a complete, validated response and send it to Flux TTS; use the documented Speak and Flush lifecycle, forward audio frames as they arrive, and explicitly signal completion. This improves audio delivery without speaking partial content that may still change or fail safety checks.
3. Negotiate a concrete streaming format, such as mono `linear16` at a documented sample rate. On the frontend, play ordered PCM frames using Web Audio/AudioWorklet with a bounded queue; account for sample rate, jitter, backpressure, autoplay and audio-context suspension. Do not treat each raw frame as a WAV or MP3 file.
4. Map one assistant message to one stream ID. On Stop, navigation, language/voice change or a new turn, cancel and close both sides, discard stale frames, and prevent overlapping playback. Preserve text and allow replay.
5. On setup failure before playback, fall back to the existing Deepgram batch endpoint, then browser synthesis if supported. If a stream fails after playback begins, do not replay the full message: resume only when an accurate unspoken boundary is known; otherwise stop and offer explicit replay or readable text. A closed socket or autoplay rejection must not leave the interface stuck.
6. Once this works, evaluate sending stable, safety-approved sentence chunks while chat is still generating. Preserve order and wait for explicit finalization. A UI decision is needed for the existing requirement to show text with speech; autoplay failure and timeouts must always reveal readable text. Never speak tokens that later validation may retract or replace.

## Phase 3 — stream STT without duplicate recognition

1. Add a backend-proxied Nova-3 `/v1/listen` WebSocket. A turn uses exactly one primary recognizer; do not run browser recognition and Deepgram recognition simultaneously for the same turn.
2. Capture microphone audio with one stream, send correctly described audio chunks, and surface interim text in one editable message. Commit final segments in order and send the user message to chat only once. Preserve manual Stop and allow enough silence for older speakers; tune endpointing with real users.
3. If the cloud connection fails before or during a turn, retain any usable final transcript and offer retry or browser recognition for a new turn. Do not silently submit both recognizers or discard text. Keep the existing batch fallback as a controlled recovery path when a recording is available.
4. Close connections and microphone tracks on cancellation, navigation, denied permissions, timeout and disconnect. Bound duration, frame size, buffers, concurrency and idle lifetime. Do not store raw audio or reveal permanent API keys.

## Phase 4 — integration, safety and rollout

- Add automated contract tests for ordered audio and transcript frames, all language/voice mappings, finalization, duplicate turns, partial failures, reconnect, cancellation, timeout and no-key startup.
- Manually test Chrome and Edge, mobile where supported, playback unlock, headphones/speakers, slow network, two voices per language and native pronunciation of critical numbers. Confirm account access to early-access voices and listen to the actual output.
- Test proxy/WebSocket support in Docker and deployment environments. Explicitly handle provider concurrency, costs, network outages and backend restarts.
- Roll out behind a feature flag, retain the current batch and browser paths, compare baseline and streaming latency/error metrics, and only make streaming the default after successful results. Evaluate the India regional endpoint separately for latency and data-region requirements; do not change data residency silently.

## Relevant files

- `eld_backend/app/api/voice.py`, `eld_backend/app/services/deepgram_speech.py`, `eld_backend/app/services/transcription.py`
- `eld_frontend/src/features/voice/useSpeechSynthesis.ts`, `useVoiceraVoice.ts`, `speechSegments.ts`, `voicePreference.ts`
- `eld_frontend/src/pages/CheckPage.tsx`, `eld_frontend/src/services/api.ts`

## Sources

- https://developers.deepgram.com/docs/flux-tts/voices
- https://developers.deepgram.com/docs/nova-3-language-prompting
- https://developers.deepgram.com/docs/models-languages-overview
- https://developers.deepgram.com/docs/twilio-and-deepgram-tts
- https://developers.deepgram.com/docs/text-to-speech-latency
- https://developers.deepgram.com/docs/flux-tts/context
