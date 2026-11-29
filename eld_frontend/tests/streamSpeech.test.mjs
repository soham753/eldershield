import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/voice/streamSpeech.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
  .replace("from '../../services/api'", `from 'data:text/javascript,export const SPEECH_STREAM_URL="/stream"'`);
const { streamSpeech } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('PCM frames are decoded and played in order, including an odd byte boundary', async () => {
  const played = [];
  let closed = false;
  class FakeAudioContext {
    constructor() { this.state = 'running'; this.currentTime = 0; this.destination = {}; }
    async resume() {}
    async close() { closed = true; }
    createBuffer(_channels, length, sampleRate) {
      const data = new Float32Array(length);
      return { duration: length / sampleRate, getChannelData: () => data, data };
    }
    createBufferSource() {
      return { playbackRate: { value: 1 }, connect() {}, stop() {}, start() { played.push([...this.buffer.data]); queueMicrotask(() => this.onended()); } };
    }
  }
  globalThis.window = { AudioContext: FakeAudioContext };
  const chunks = [new Uint8Array([0, 64, 0]), new Uint8Array([128])];
  globalThis.fetch = async () => ({ ok: true, body: { getReader: () => ({ read: async () => chunks.length ? { value: chunks.shift(), done: false } : { done: true } }) } });
  let started = 0;
  await streamSpeech('Hello', 'en', 'default', 1, new AbortController().signal, () => { started++; });
  assert.deepEqual(played, [[0.5], [-1]]);
  assert.equal(started, 1);
  assert.equal(closed, true);
});
