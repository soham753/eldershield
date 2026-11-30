import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/voice/silenceDetector.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { createSilenceDetector, createAdaptiveVad } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

test('stops only after sound followed by silence, and cancels on resumed speech or manual stop', () => {
  const oldSet = globalThis.setTimeout, oldClear = globalThis.clearTimeout;
  const pending = new Map();
  let id = 0, stopped = 0;
  globalThis.setTimeout = (fn, delay) => { assert.equal(delay, 3500); pending.set(++id, fn); return id; };
  globalThis.clearTimeout = (key) => pending.delete(key);
  try {
    const detector = createSilenceDetector(() => { stopped++; });
    detector.update(0);
    assert.equal(pending.size, 0);
    detector.update(0.2);
    detector.update(0);
    assert.equal(pending.size, 1);
    detector.update(0.2);
    assert.equal(pending.size, 0);
    detector.update(0);
    detector.reset();
    assert.equal(pending.size, 0);
    detector.update(0.2);
    detector.update(0);
    [...pending.values()][0]();
    assert.equal(stopped, 1);
    detector.update(0);
    assert.equal(pending.size, 0);
  } finally { globalThis.setTimeout = oldSet; globalThis.clearTimeout = oldClear; }
});

test('adaptive VAD calibrates room noise, counts down on pause, cancels on resumed speech, and auto-submits', () => {
  const oldSet = globalThis.setTimeout, oldClear = globalThis.clearTimeout;
  const oldSetInt = globalThis.setInterval, oldClearInt = globalThis.clearInterval;
  const timeouts = new Map();
  const intervals = new Map();
  let tid = 0, iid = 0;
  let ended = 0, started = 0;
  const countdowns = [];
  globalThis.setTimeout = (fn, delay) => { assert.equal(delay, 1800); timeouts.set(++tid, fn); return tid; };
  globalThis.clearTimeout = (key) => timeouts.delete(key);
  globalThis.setInterval = (fn) => { intervals.set(++iid, fn); return iid; };
  globalThis.clearInterval = (key) => intervals.delete(key);
  try {
    const vad = createAdaptiveVad({
      silenceMs: 1800,
      onSpeechStart: () => { started++; },
      onSpeechEnd: () => { ended++; },
      onCountdown: (sec) => countdowns.push(sec),
    });
    // Room noise floor around 0.04 should not trigger speech
    for (let i = 0; i < 6; i++) vad.update(0.04);
    assert.equal(started, 0);
    assert.equal(vad.hasHeardSpeech(), false);
    // Single frame transient should not trigger speech
    vad.update(0.08);
    vad.update(0.03);
    assert.equal(started, 0);
    // Two sustained speech frames trigger speech
    vad.update(0.15);
    vad.update(0.18);
    assert.equal(started, 1);
    assert.equal(vad.hasHeardSpeech(), true);
    // Silence arms 1800ms timer + 2s countdown
    vad.update(0.02);
    assert.equal(timeouts.size, 1);
    assert.equal(intervals.size, 1);
    assert.equal(countdowns.at(-1), 2);
    // Resumed speech cancels pending end-of-turn timer
    vad.update(0.19);
    assert.equal(timeouts.size, 0);
    assert.equal(countdowns.at(-1), null);
    // Pausing again completes utterance
    vad.update(0.02);
    assert.equal(timeouts.size, 1);
    [...intervals.values()][0]();
    [...timeouts.values()][0]();
    assert.equal(ended, 1);
    assert.equal(vad.hasHeardSpeech(), false);
  } finally {
    globalThis.setTimeout = oldSet;
    globalThis.clearTimeout = oldClear;
    globalThis.setInterval = oldSetInt;
    globalThis.clearInterval = oldClearInt;
  }
});
