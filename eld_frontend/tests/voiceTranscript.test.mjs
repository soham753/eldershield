import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const asUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const reactUrl = asUrl(`
  export const useCallback = (fn) => fn;
  export const useEffect = (fn) => { fn(); };
  export const useRef = (value) => ({ current: value });
  export const useState = (value) => [value, () => {}];
`);
const micUrl = asUrl('export const useMicAudioLevel = () => 0;');
const silenceSource = await readFile(new URL('../src/features/voice/silenceDetector.ts', import.meta.url), 'utf8');
const silenceUrl = asUrl(ts.transpileModule(silenceSource, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText);
const speechUrl = asUrl(`
  export const useSpeechSynthesis = () => ({
    speak() {}, stop() {}, isSpeaking: false, speechStatus: 'idle', speechProvider: '', retryPlayback() {}
  });
`);
const apiUrl = asUrl(`
  export const subscribeHealth = (listener) => { listener({providers: {deepgram_configured: false, groq_configured: false}}); return () => {}; };
  export const transcribeRecordingResult = async () => { throw new Error('not configured'); };
`);
const source = await readFile(new URL('../src/features/voice/useVoiceraVoice.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace("from 'react'", `from '${reactUrl}'`)
  .replace("from './useMicAudioLevel'", `from '${micUrl}'`)
  .replace("from './useSpeechSynthesis'", `from '${speechUrl}'`)
  .replace("from './silenceDetector'", `from '${silenceUrl}'`)
  .replace("from '../../services/api'", `from '${apiUrl}'`);
const { useVoiceraVoice } = await import(asUrl(compiled));

function setup() {
  class Recognition {
    constructor() { globalThis.__recognition = this; }
    start() {}
    stop() {}
  }
  globalThis.window = {
    SpeechRecognition: Recognition,
    setTimeout: () => 1, clearTimeout() {}, setInterval: () => 2, clearInterval() {},
  };
}
const flush = () => new Promise((resolve) => setImmediate(resolve));

test('stopping speech immediately exposes the draft, then sends the final transcript once', async () => {
  setup();
  const events = [];
  const voice = useVoiceraVoice({
    language: 'en',
    onPreparingTranscript: (text) => events.push(['draft', text]),
    onSendTranscript: (text) => events.push(['send', text]),
  });
  voice.startListening();
  globalThis.__recognition.onresult({ results: [[{ transcript: 'hello there' }]] });
  voice.stopListening(true);
  assert.deepEqual(events, [['draft', 'hello there']]);
  await flush();
  assert.deepEqual(events, [['draft', 'hello there'], ['send', 'hello there']]);
});

test('canceling speech does not create or send a draft', async () => {
  setup();
  const events = [];
  const voice = useVoiceraVoice({
    language: 'en',
    onPreparingTranscript: (text) => events.push(['draft', text]),
    onSendTranscript: (text) => events.push(['send', text]),
  });
  voice.startListening();
  globalThis.__recognition.onresult({ results: [[{ transcript: 'hello there' }]] });
  voice.stopListening(false);
  await flush();
  assert.deepEqual(events, []);
});

test('canceling a turn while it is being finalized removes the draft and prevents submission', async () => {
  setup();
  const events = [];
  const voice = useVoiceraVoice({
    language: 'en',
    onPreparingTranscript: (text) => events.push(['draft', text]),
    onCancelTranscript: () => events.push(['cancel']),
    onSendTranscript: (text) => events.push(['send', text]),
  });
  voice.startListening();
  globalThis.__recognition.onresult({ results: [[{ transcript: 'hello there' }]] });
  voice.stopListening(true);
  voice.stopListening(false);
  await flush();
  assert.deepEqual(events, [['draft', 'hello there'], ['cancel']]);
});
