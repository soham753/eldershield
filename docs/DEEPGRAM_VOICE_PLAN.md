# Deepgram voice repair plan

Reviewed 29 November 2026. Batch transcription and Flux speech use the async SDK, silence is distinguished from provider failure, and cancelling a pending transcription prevents a stale submission. Deepgram TTS now uses the documented default format and falls back to browser speech; Gemini TTS has been removed. Live English and Gujarati requests through the backend speech endpoint returned Deepgram audio, but browser playback and six-language validation remain incomplete.

## Findings in the current application

- `eld_backend/app/services/transcription.py` sends recorded audio to Deepgram Nova-3 with `language=multi`, then tries Groq Whisper. It returns the selected hint as the Deepgram result language, not a verified detected language. Empty transcripts and provider failures eventually become the same 503 response.
- `eld_frontend/src/features/voice/useVoiceraVoice.ts` uses browser recognition for live text where available and records audio when cloud is configured. It sends that recording to cloud STT only if the browser did not produce a transcript, avoiding duplicate transcription. Cloud fallback begins after recording stops and can take up to 15 seconds.
- `eld_backend/app/services/deepgram_speech.py` calls Flux TTS `/v2/speak` with a language-specific voice. `app/api/voice.py` waits up to 15 seconds for Deepgram by default and the frontend permits up to 18 seconds for each audio segment before browser fallback. Long responses are split into shorter chunks and the next is prefetched. Configured means a nonempty key, not that the key, model, account access or provider is working.
- The frontend cleans speech text, segments responses, prefetches later audio and falls back to browser synthesis. Actual browser voices, autoplay policies and availability differ. Text display is currently tied to speech readiness in parts of the flow, so errors or delays need explicit handling.
- Deepgram calls use the async SDK with an HTTP client and bounded retries. The SDK is an integration choice, not a prerequisite for a valid REST request.

## Provider and language decisions

Use Nova-3 for all six selected languages, with the selected language as the default transcription mode. Offer `multi` with language hints for mixed-language speech only after testing. Nova-3's multilingual model lists English, Gujarati, Hindi, Marathi, Tamil and Bengali. Confirm with real speech and accents before claiming accuracy.

For output, start with the existing Flux TTS voice IDs, all listed in Deepgram's voice catalog:

| Language | Code | Proposed voice | Catalog status |
| --- | --- | --- | --- |
| English | en | `flux-haley-en` | Standard catalog |
| Gujarati | gu | `flux-bhavna-gu` | Early access |
| Hindi | hi | `flux-anjali-hi` | Standard catalog |
| Marathi | mr | `flux-pooja-mr` | Early access |
| Tamil | ta | `flux-kavya-ta` | Early access |
| Bengali | bn | `flux-afsana-bn` | Early access |

Early-access languages do not have Deepgram text normalization for numbers, dates and abbreviations. Normalize carefully for spoken output without changing the visible message, and test phone numbers, medication doses, times and dates with native speakers. Do not ship unverified conversion of critical numbers; retain the visible text and offer a repeat control. Confirm availability and account access for each selected voice. Flux TTS uses `/v2/speak`; Aura uses a different endpoint and voice family.

## Implementation sequence

1. **Instrument and reproduce.** Add privacy-safe timing and outcome metrics for recording, STT, chat, TTS and playback; classify missing configuration, credential/permission failure, rate limit, timeout, network, no speech and invalid audio. Never log keys, audio or transcript content. Test real responses with the user's configured key, without putting it in source control. Make health report configured status separately from verified provider availability.
2. **Consolidate the Deepgram integration.** Add a pinned compatible `deepgram-sdk` and use its async client for batch STT and Flux v2 TTS after verifying the installed SDK method signatures. Reuse clients where appropriate, configure bounded retries, distinguish retryable errors, and ensure shutdown cleanup. Avoid stacking SDK retries with application retries. Preserve startup without keys and provide placeholders in `.env.example`.
3. **Repair STT and turn handling.** Select an explicit primary recognizer per session; submit each user turn exactly once. Show interim transcription immediately, then reconcile the final result in the same message. Preserve the user's draft and allow correction/retry if cloud STT fails. Send an accurate supported audio type and validate size, duration and empty input. Correctly distinguish no speech from service failure. Return detected language only when actually supplied and supported, otherwise identify it as the selected hint.
4. **Repair TTS and synchronization.** Request a documented Flux voice and explicit output format, validate the provider response and forward a matching content type. Use the selected response language, never silently select English for an unsupported language. Clean emoji and formatting without removing meaningful punctuation, script, or numbers. Preserve the assistant text and make playback readiness, blocked autoplay, stop, replay and fallback visible. Keep message display responsive even when audio fails or the user disables voice.
5. **Set an end-to-end latency budget.** Measure before selecting production thresholds. Bound the whole provider chain rather than adding timeouts per provider; limit retries and fall back promptly. Preserve ordered segments and cancel pending audio on stop, new turn, language change or navigation. Record time to first transcript, final transcript, first response text and audible speech.
6. **Add streaming after batch is reliable.** Prototype backend-proxied Nova-3 WebSocket transcription with interim and final events, sensible turn detection for older speakers and explicit stop. Test client audio format, reconnect, backpressure and cancellation. Add streaming Flux TTS only if measured batch latency remains unacceptable; test raw audio encoding and browser playback rather than assuming MP3 semantics. Never expose the permanent API key to the browser.
7. **Verify and document.** Add mocked provider-contract and state-machine tests, plus live opt-in smoke tests for all six languages, permission denial, silence, invalid/expired key, unavailable provider, rate limits, slow network, browser voice absence and autoplay blocking. Test real Chrome/Edge and microphones, cancellation, duplicate turns, mixed-language phrases and no-key startup. Measure and report actual latency and account limitations. Update run instructions and user-visible fallback messages.

## Acceptance criteria

- One user action produces at most one submitted message; interim text is not duplicated and can be corrected.
- All six languages are exercised for STT and TTS with actual provider credentials and native-speaker review; early-access and account restrictions are reported accurately.
- Missing keys do not stop the app. If cloud and browser speech fail, the message stays readable and typing remains usable.
- Stop/retry, language changes, autoplay rejection, timeouts and network errors do not leave the interface stuck or produce overlapping audio.
- No credentials, raw audio or transcript content are written to logs. Cloud processing and fallback limitations are disclosed.
- Automated and live/manual results, supported browsers, measured latencies and remaining failures are documented; no performance targets are claimed as already achieved.

## Sources

- https://github.com/deepgram/deepgram-python-sdk
- https://developers.deepgram.com/reference/deepgram-api-overview
- https://developers.deepgram.com/docs/tts-models-languages-overview
- https://developers.deepgram.com/docs/models-languages-overview
- https://developers.deepgram.com/docs/nova-3-language-prompting
- https://developers.deepgram.com/docs/flux-tts/voices
- https://developers.deepgram.com/reference/speak/v-2/audio/generate
