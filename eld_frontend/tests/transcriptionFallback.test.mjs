import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const asUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const reactUrl = asUrl(`
  export const useCallback = (fn) => fn;
  export const useEffect = (fn) => { fn(); };
  export const useRef = (value) => ({ current: value });
  export const useState = (value) => { const i = globalThis.__voiceStateIndex++; return [i === 6 ? true : i === 7 ? globalThis.__deepgram : value, () => {}]; };
`);
const micUrl = asUrl('export const useMicAudioLevel = () => 0;');
const speechUrl = asUrl('export const useSpeechSynthesis = () => ({ speak() {}, stop() {}, isSpeaking: false, speechStatus: "idle", speechProvider: "", retryPlayback() {} });');
const silenceSource = await readFile(new URL('../src/features/voice/silenceDetector.ts', import.meta.url), 'utf8');
const silenceUrl = asUrl(ts.transpileModule(silenceSource, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText);
const apiUrl = asUrl(`
  export const subscribeHealth = () => () => {};
  export const transcribeRecordingResult = (...args) => globalThis.__transcribe(...args);
`);
const source = await readFile(new URL('../src/features/voice/useVoiceraVoice.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace("from 'react'", `from '${reactUrl}'`)
  .replace("from './useMicAudioLevel'", `from '${micUrl}'`)
  .replace("from './useSpeechSynthesis'", `from '${speechUrl}'`)
  .replace("from './silenceDetector'", `from '${silenceUrl}'`)
  .replace("from '../../services/api'", `from '${apiUrl}'`);
const { useVoiceraVoice } = await import(asUrl(compiled));
const flush = () => new Promise((resolve) => setImmediate(resolve));

function setup() {
  globalThis.__voiceStateIndex = 0;
  globalThis.__deepgram = false;
  globalThis.__browserStarts = 0;
  globalThis.window = {
    SpeechRecognition: class { constructor() { globalThis.__recognition = this; } start() { globalThis.__browserStarts++; } stop() {} },
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 2, clearInterval() {},
  };
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: {
    mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) },
  } });
  globalThis.MediaRecorder = class {
    constructor() { this.state = 'inactive'; this.mimeType = 'audio/webm'; }
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; this.ondataavailable({ data: new Blob(['audio']) }); this.onstop(); }
  };
}

test('browser transcript is sent once without a cloud transcription request', async () => {
  setup();
  const events = [];
  let cloudCalls = 0;
  globalThis.__transcribe = async () => { cloudCalls++; return 'different cloud text'; };
  const voice = useVoiceraVoice({ language: 'en', onSendTranscript: (text) => events.push(text) });
  voice.startListening();
  await flush();
  globalThis.__recognition.onresult({ results: [[{ transcript: 'hello there' }]] });
  voice.stopListening(true);
  await flush();
  assert.deepEqual(events, ['hello there']);
  assert.equal(cloudCalls, 0);
});

test('cloud transcription is used once when the browser returns no text', async () => {
  setup();
  const events = [];
  let cloudCalls = 0;
  globalThis.__transcribe = async () => { cloudCalls++; return { transcript: 'cloud transcript' }; };
  const voice = useVoiceraVoice({ language: 'en', onSendTranscript: (text) => events.push(text) });
  voice.startListening();
  await flush();
  voice.stopListening(true);
  await flush();
  assert.deepEqual(events, ['cloud transcript']);
  assert.equal(cloudCalls, 1);
});

test('auto detection uses only cloud recognition and forwards detected language', async () => {
  setup();
  globalThis.__deepgram = true;
  const events = [];
  let cloudCalls = 0;
  globalThis.__transcribe = async (_recording, _language, _timeout, _signal, auto) => {
    cloudCalls++;
    assert.equal(auto, true);
    return { transcript: 'hello', detected_language: 'en' };
  };
  const voice = useVoiceraVoice({ language: 'gu', autoDetectLanguage: true, onSendTranscript: (text, language) => events.push([text, language]) });
  voice.startListening();
  await flush();
  voice.stopListening(true);
  await flush();
  assert.equal(cloudCalls, 1);
  assert.equal(globalThis.__browserStarts, 0);
  assert.deepEqual(events, [['hello', 'en']]);
});
