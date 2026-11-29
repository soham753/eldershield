import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const asUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const reactUrl = asUrl(`
  export const useCallback = (fn) => fn;
  export const useEffect = (fn) => { fn(); };
  export const useRef = (value) => ({current: value});
  export const useState = (value) => [value, (next) => globalThis.__speechStates.push(next)];
`);
const apiUrl = asUrl(`
  export const subscribeHealth = (listener) => { globalThis.__fetchHealth().then(listener); return () => {}; };
  export const fetchSpeechAudio = (...args) => globalThis.__fetchSpeechAudio(...args);
`);
const cleanUrl = asUrl('export const cleanSpeechText = (text) => text.trim();');
const segmentSource = await readFile(new URL('../src/features/voice/speechSegments.ts', import.meta.url), 'utf8');
const segmentUrl = asUrl(ts.transpileModule(segmentSource, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText);
const preferenceSource = await readFile(new URL('../src/features/voice/voicePreference.ts', import.meta.url), 'utf8');
const preferenceUrl = asUrl(ts.transpileModule(preferenceSource, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText);
const source = await readFile(new URL('../src/features/voice/useSpeechSynthesis.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace("from 'react'", `from '${reactUrl}'`)
  .replace("from '../../services/api'", `from '${apiUrl}'`)
  .replace("from './cleanSpeechText'", `from '${cleanUrl}'`)
  .replace("from './speechSegments'", `from '${segmentUrl}'`);
const streamUrl = asUrl('export const streamSpeech = (...args) => globalThis.__streamSpeech(...args);');
const readyCompiled = compiled.replace("from './voicePreference'", `from '${preferenceUrl}'`).replace("from './streamSpeech'", `from '${streamUrl}'`);
const { useSpeechSynthesis } = await import(asUrl(readyCompiled));
const { saveVoiceVariant } = await import(preferenceUrl);

const flush = () => new Promise((resolve) => setImmediate(resolve));
function setup() {
  globalThis.__speechStates = [];
  globalThis.__fetchHealth = async () => ({ providers: { deepgram_configured: true } });
  globalThis.__fetchSpeechAudio = async () => ({ audio: new Blob(['audio']), provider: 'deepgram' });
  globalThis.window = {
    setInterval: () => 1, clearInterval: () => {}, setTimeout, clearTimeout,
    speechSynthesis: {
      cancel() {}, getVoices: () => [],
      speak(utterance) { queueMicrotask(() => utterance.onstart?.()); },
    },
  };
  globalThis.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
}

test('autoplay block reveals text and the retry plays the prepared Deepgram audio', async () => {
  setup();
  let attempts = 0;
  globalThis.Audio = class {
    pause() {}
    play() {
      attempts++;
      return attempts === 1 ? Promise.reject(new DOMException('blocked', 'NotAllowedError')) : Promise.resolve();
    }
  };
  const speech = useSpeechSynthesis();
  await flush();
  let revealed = 0;
  speech.speak('Hello', 'en', 1, undefined, () => { revealed++; });
  await flush();
  assert.equal(revealed, 1);
  assert.ok(globalThis.__speechStates.includes('blocked'));
  speech.retryPlayback();
  await flush();
  assert.equal(attempts, 2);
  assert.equal(revealed, 1);
  assert.ok(globalThis.__speechStates.includes('playing'));
  speech.stop();
});

test('cloud failure uses browser voice and reveals text only once', async () => {
  setup();
  globalThis.__fetchSpeechAudio = async () => { throw new Error('unavailable'); };
  const speech = useSpeechSynthesis();
  await flush();
  let revealed = 0;
  speech.speak('Hello', 'en', 1, undefined, () => { revealed++; });
  await flush();
  assert.equal(revealed, 1);
  assert.ok(globalThis.__speechStates.includes('browser'));
  speech.stop();
});

test('streaming failure before audio falls back to batch', async () => {
  setup();
  window.AudioContext = class {};
  globalThis.__streamSpeech = async () => { throw new Error('offline'); };
  let batchCalls = 0;
  globalThis.__fetchSpeechAudio = async () => { batchCalls++; return { audio: new Blob(['audio']), provider: 'deepgram' }; };
  globalThis.Audio = class { pause() {} play() { return Promise.resolve(); } };
  const speech = useSpeechSynthesis();
  await flush();
  speech.speak('Hello', 'en');
  await flush();
  assert.equal(batchCalls, 1);
  assert.ok(globalThis.__speechStates.includes('playing'));
  speech.stop();
});

test('streaming failure after playback does not replay the segment', async () => {
  setup();
  window.AudioContext = class {};
  globalThis.__streamSpeech = async (_text, _language, _variant, _rate, _signal, started) => { started(); throw new Error('disconnected'); };
  let batchCalls = 0;
  globalThis.__fetchSpeechAudio = async () => { batchCalls++; };
  const speech = useSpeechSynthesis();
  await flush();
  speech.speak('Hello', 'en');
  await flush();
  assert.equal(batchCalls, 0);
  assert.ok(globalThis.__speechStates.includes('unavailable'));
  speech.stop();
});

test('a Gemini key alone does not trigger a cloud speech request', async () => {
  setup();
  globalThis.__fetchHealth = async () => ({ providers: { deepgram_configured: false, gemini_configured: true } });
  let requests = 0;
  globalThis.__fetchSpeechAudio = async () => { requests++; throw new Error('unexpected'); };
  const speech = useSpeechSynthesis();
  await flush();
  speech.speak('Hello', 'en');
  await flush();
  assert.equal(requests, 0);
  assert.ok(globalThis.__speechStates.includes('browser'));
  speech.stop();
});

test('the saved voice choice is sent to the speech service', async () => {
  setup();
  let received;
  globalThis.__fetchSpeechAudio = async (_text, _language, _signal, variant) => {
    received = variant;
    return { audio: new Blob(['audio']), provider: 'deepgram' };
  };
  globalThis.Audio = class { pause() {} play() { return Promise.resolve(); } };
  saveVoiceVariant('alternate');
  const speech = useSpeechSynthesis();
  await flush();
  speech.speak('Hello', 'en');
  await flush();
  assert.equal(received, 'alternate');
  speech.stop();
  saveVoiceVariant('default');
});

test('does not silently use a different language when browser voices are known', async () => {
  setup();
  globalThis.__fetchSpeechAudio = async () => { throw new Error('unavailable'); };
  let spoken = 0;
  window.speechSynthesis.getVoices = () => [{ lang: 'en-US' }];
  window.speechSynthesis.speak = () => { spoken++; };
  const speech = useSpeechSynthesis();
  await flush();
  let revealed = 0;
  speech.speak('નમસ્તે', 'gu', 1, undefined, () => { revealed++; });
  await flush();
  assert.equal(spoken, 0);
  assert.equal(revealed, 1);
  assert.ok(globalThis.__speechStates.includes('unavailable'));
  speech.stop();
});

test('stopping a pending request aborts it and releases the waiting response', async () => {
  setup();
  let aborted = false;
  globalThis.__fetchSpeechAudio = (_text, _language, signal) => new Promise((_resolve, reject) => {
    signal.addEventListener('abort', () => { aborted = true; reject(new Error('aborted')); });
  });
  const speech = useSpeechSynthesis();
  await flush();
  let revealed = 0;
  speech.speak('Hello', 'en', 1, undefined, () => { revealed++; });
  speech.stop();
  await flush();
  assert.equal(aborted, true);
  assert.equal(revealed, 1);
  assert.ok(!globalThis.__speechStates.includes('browser'));
});

test('long responses prefetch the next segment and play in order', async () => {
  setup();
  const requested = [];
  const played = [];
  const instances = [];
  globalThis.__fetchSpeechAudio = async (text) => {
    requested.push(text);
    return { audio: new Blob([text]), provider: 'deepgram' };
  };
  globalThis.Audio = class {
    constructor() { this.index = instances.length; instances.push(this); }
    pause() {}
    play() { played.push(this.index); return Promise.resolve(); }
  };
  const speech = useSpeechSynthesis();
  await flush();
  speech.speak('a'.repeat(1200) + 'b'.repeat(100), 'en');
  await flush();
  assert.equal(requested.length, 2);
  assert.deepEqual(played, [0]);
  instances[0].onended();
  await flush();
  assert.deepEqual(played, [0, 1]);
  speech.stop();
});

test('browser fallback selects the requested language voice', async () => {
  for (const [language, tag] of Object.entries({ en: 'en-IN', gu: 'gu-IN', hi: 'hi-IN', mr: 'mr-IN', ta: 'ta-IN', bn: 'bn-IN' })) {
    setup();
    globalThis.__fetchHealth = async () => ({ providers: { deepgram_configured: false, gemini_configured: false } });
    let spoken;
    globalThis.window.speechSynthesis.getVoices = () => [{ lang: tag, name: 'Test voice' }];
    globalThis.window.speechSynthesis.speak = (utterance) => { spoken = utterance; queueMicrotask(() => utterance.onstart?.()); };
    const speech = useSpeechSynthesis();
    await flush();
    speech.speak('Test', language);
    await flush();
    assert.equal(spoken.lang, tag);
    assert.equal(spoken.voice.lang, tag);
    speech.stop();
  }
});

test('a failed voice for one language does not disable Deepgram for another', async () => {
  setup();
  const requested = [];
  globalThis.__fetchSpeechAudio = async (_text, language) => {
    requested.push(language);
    if (language === 'gu') throw new Error('voice unavailable');
    return { audio: new Blob(['audio']), provider: 'deepgram' };
  };
  globalThis.Audio = class { pause() {} play() { return Promise.resolve(); } };
  const speech = useSpeechSynthesis();
  await flush();
  speech.speak('Gujarati test', 'gu');
  await flush();
  speech.speak('English test', 'en');
  await flush();
  assert.deepEqual(requested, ['gu', 'en']);
  assert.ok(globalThis.__speechStates.includes('playing'));
  speech.stop();
});

test('the next response tries backend speech after a transient failure', async () => {
  setup();
  const requested = [];
  globalThis.__fetchSpeechAudio = async (_text, language) => {
    requested.push(language);
    if (requested.length === 1) throw new Error('temporarily unavailable');
    return { audio: new Blob(['audio']), provider: 'deepgram' };
  };
  globalThis.Audio = class { pause() {} play() { return Promise.resolve(); } };
  const speech = useSpeechSynthesis();
  await flush();
  speech.speak('First response', 'gu');
  await flush();
  speech.speak('Second response', 'gu');
  await flush();
  assert.deepEqual(requested, ['gu', 'gu']);
  assert.ok(globalThis.__speechStates.includes('playing'));
  speech.stop();
});
