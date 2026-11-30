import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const asUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;

const stateSlots = [];
const effects = [];
let slotCursor = 0;
function resetHooks() {
  stateSlots.length = 0;
  effects.length = 0;
  slotCursor = 0;
}

const reactUrl = asUrl(`
  export const useCallback = (fn) => fn;
  export const useRef = (value) => {
    const idx = globalThis.__slot();
    if (!(idx in globalThis.__states)) globalThis.__states[idx] = { current: value };
    return globalThis.__states[idx];
  };
  export const useState = (init) => {
    const idx = globalThis.__slot();
    if (!(idx in globalThis.__states)) globalThis.__states[idx] = init;
    return [globalThis.__states[idx], (next) => {
      globalThis.__states[idx] = typeof next === 'function' ? next(globalThis.__states[idx]) : next;
    }];
  };
  export const useEffect = (fn, deps) => { globalThis.__effects.push({ fn, deps }); };
`);

const callAudioUrl = asUrl(`
  export const unlockCallAudio = () => { globalThis.__tones.push('unlock'); };
  export const playCallTone = (kind) => { globalThis.__tones.push(kind); };
`);

const source = await readFile(new URL('../src/features/voice/useVoiceCallSession.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace("from 'react'", `from '${reactUrl}'`)
  .replace("from './callAudio'", `from '${callAudioUrl}'`);
const { useVoiceCallSession } = await import(asUrl(compiled));

globalThis.__states = stateSlots;
globalThis.__effects = effects;
globalThis.__slot = () => slotCursor++;

function renderSession(props) {
  slotCursor = 0;
  effects.length = 0;
  const res = useVoiceCallSession(props);
  for (const eff of effects) eff.fn();
  return res;
}

function setupTimers() {
  const timers = new Map();
  let nextId = 0;
  globalThis.window = {
    setTimeout: (fn, delay) => { const id = ++nextId; timers.set(id, { fn, delay }); return id; },
    clearTimeout: (id) => { timers.delete(id); },
    setInterval: () => ++nextId,
    clearInterval: () => {},
  };
  return timers;
}

test('call session auto-rearms mic after reply finishes and cleans up on endCall', () => {
  resetHooks();
  globalThis.__tones = [];
  const timers = setupTimers();
  let starts = 0, stops = 0, aborts = 0, stopSpeakCount = 0;
  const base = {
    isSupported: true,
    isListening: false,
    isTranscribing: false,
    isResponding: false,
    isThinking: false,
    speechStatus: 'idle',
    voiceEnabled: true,
    onStartListening: () => { starts++; return true; },
    onStopListening: () => { stops++; },
    onStopSpeaking: () => { stopSpeakCount++; },
    onAbortInFlight: () => { aborts++; },
    onClearVoiceError: () => {},
  };

  let session = renderSession(base);
  assert.equal(session.startCall(), true);
  assert.equal(starts, 1);
  assert.deepEqual(globalThis.__tones, ['unlock', 'start']);

  session = renderSession({ ...base, isListening: true });
  session.markTurnDispatched();

  // While thinking or speaking, mic must not re-arm prematurely
  session = renderSession({ ...base, isThinking: true, isResponding: true, speechStatus: 'playing' });
  assert.equal(timers.size, 0);

  // Once reply and speech both settle, re-arm timer is scheduled (~450ms echo cooldown)
  session = renderSession({ ...base, isThinking: false, isResponding: false, speechStatus: 'idle' });
  assert.equal(timers.size, 1);
  const firstTimer = [...timers.values()][0];
  assert.equal(firstTimer.delay, 450);
  firstTimer.fn();
  assert.equal(starts, 2);
  assert.equal(globalThis.__tones.at(-1), 'ready');

  // Barge-in interrupts speaking and re-arms immediately
  session = renderSession({ ...base, isResponding: true, speechStatus: 'playing' });
  session.handlePrimaryCallAction();
  assert.equal(stopSpeakCount, 1);
  const bargeTimer = [...timers.values()].at(-1);
  assert.equal(bargeTimer.delay, 120);
  bargeTimer.fn();
  assert.equal(starts, 3);

  // End Call stops speech/mic, aborts active stream, and exits call cleanly
  session.endCall();
  session = renderSession(base);
  assert.equal(session.inCall, false);
  assert.equal(aborts, 1);
  assert.ok(stops >= 1);
  assert.equal(globalThis.__tones.at(-1), 'end');
});

test('call session handles blocked TTS and consecutive empty turns without looping forever', () => {
  resetHooks();
  globalThis.__tones = [];
  const timers = setupTimers();
  let starts = 0;
  const base = {
    isSupported: true,
    isListening: false,
    isTranscribing: false,
    isResponding: false,
    isThinking: false,
    speechStatus: 'idle',
    voiceEnabled: true,
    onStartListening: () => { starts++; return true; },
    onStopListening: () => {},
    onStopSpeaking: () => {},
    onAbortInFlight: () => {},
    onClearVoiceError: () => {},
  };

  let session = renderSession(base);
  session.startCall();
  session = renderSession({ ...base, isListening: true });
  session.markTurnDispatched();

  // Blocked playback pauses instead of stealing focus
  session = renderSession({ ...base, speechStatus: 'blocked' });
  assert.equal(timers.size, 0);
  session = renderSession({ ...base, speechStatus: 'blocked' });
  assert.equal(session.callPaused, true);

  // Consecutive empty turns retry once, then pause standby
  session = renderSession(base);
  session.startCall();
  session = renderSession(base);
  session.handleEmptySpeech('no_speech');
  assert.equal(timers.size, 1);
  [...timers.values()][0].fn();
  assert.equal(starts, 3);
  timers.clear();
  session.handleEmptySpeech('no_speech');
  assert.equal(timers.size, 0);
  session = renderSession(base);
  assert.equal(session.callPaused, true);
});
