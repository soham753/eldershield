import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const asUrl = (text) => `data:text/javascript;base64,${Buffer.from(text).toString('base64')}`;
const cacheSource = await readFile(new URL('../src/services/requestCache.ts', import.meta.url), 'utf8');
const cacheCode = ts.transpileModule(cacheSource, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const cacheUrl = asUrl(cacheCode);
const { createRequestCache } = await import(cacheUrl);

test('shares concurrent requests and briefly reuses a successful result', async () => {
  const cache = createRequestCache();
  let calls = 0;
  const load = async () => { calls++; return ['result']; };
  const [a, b] = await Promise.all([cache.read('one', load, 1000), cache.read('one', load, 1000)]);
  assert.deepEqual(a, b);
  assert.deepEqual(await cache.read('one', load, 1000), ['result']);
  assert.equal(calls, 1);
});

test('invalidation prevents an older in-flight result replacing newer data', async () => {
  const cache = createRequestCache();
  let resolveOld;
  const old = cache.read('notes:100', () => new Promise((resolve) => { resolveOld = resolve; }), 1000);
  await Promise.resolve();
  cache.invalidate('notes:');
  assert.equal(await cache.read('notes:100', async () => 'new', 1000), 'new');
  resolveOld('old');
  assert.equal(await old, 'old');
  assert.equal(await cache.read('notes:100', async () => 'unexpected', 1000), 'new');
});

test('failed reads are not cached', async () => {
  const cache = createRequestCache();
  await assert.rejects(cache.read('health', async () => { throw new Error('offline'); }, 1000));
  assert.equal(await cache.read('health', async () => 'online', 1000), 'online');
});

test('transcription differentiates silence from failure and supports cancellation', async () => {
  const source = await readFile(new URL('../src/services/api.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
    .replace("from './requestCache'", `from '${cacheUrl}'`)
    .replaceAll('import.meta.env.VITE_API_BASE_URL', 'undefined');
  const api = await import(asUrl(code));
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => ({ ok: false, status: 422, json: async () => ({ detail: 'No speech was detected. Please try again.' }) });
    assert.equal(await api.transcribeRecording(new Blob(['audio']), 'en'), '');
    globalThis.fetch = async () => ({ ok: false, status: 422, json: async () => ({ detail: 'Invalid language' }) });
    await assert.rejects(api.transcribeRecording(new Blob(['audio']), 'en'), /unavailable/);
    globalThis.fetch = (_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('cancelled')));
    });
    const controller = new AbortController();
    const pending = api.transcribeRecording(new Blob(['audio']), 'en', 5000, controller.signal);
    controller.abort();
    await assert.rejects(pending, /cancelled/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('initial data reads share requests and note changes invalidate the cached list', async () => {
  const source = await readFile(new URL('../src/services/api.ts', import.meta.url), 'utf8');
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText
    .replace("from './requestCache'", `from '${cacheUrl}'`)
    .replaceAll('import.meta.env.VITE_API_BASE_URL', 'undefined');
  const originalFetch = globalThis.fetch;
  const originalSetInterval = globalThis.setInterval;
  const originalClearInterval = globalThis.clearInterval;
  const calls = [];
  let intervalsCreated = 0;
  let intervalsCleared = 0;
  globalThis.setInterval = () => { intervalsCreated++; return 123; };
  globalThis.clearInterval = () => { intervalsCleared++; };
  const notes = Array.from({ length: 80 }, (_, i) => ({ note_id: String(i) }));
  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), method: options.method || 'GET' });
    const body = String(url).includes('/history') ? { items: [] } : String(url).includes('/notes') && !options.method ? notes : {};
    return { ok: true, json: async () => body };
  };
  try {
    const api = await import(asUrl(code));
    const results = await Promise.all([
      api.fetchHealth(), api.fetchHealth(), api.fetchHistory(), api.fetchHistory(),
      api.fetchContacts(), api.fetchContacts(), api.fetchNotes(50), api.fetchNotes(100),
    ]);
    assert.equal(calls.filter((call) => call.url.endsWith('/health')).length, 1);
    assert.equal(calls.filter((call) => call.url.includes('/history')).length, 1);
    assert.equal(calls.filter((call) => call.url.endsWith('/contacts')).length, 1);
    assert.equal(calls.filter((call) => call.url.includes('/notes?')).length, 1);
    assert.equal(results[6].length, 50);
    assert.equal(results[7].length, 80);
    const unsubscribe = [api.subscribeHealth(() => {}), api.subscribeHealth(() => {}), api.subscribeHealth(() => {})];
    await Promise.resolve();
    assert.equal(intervalsCreated, 1);
    assert.equal(calls.filter((call) => call.url.endsWith('/health')).length, 1);
    unsubscribe[0](); unsubscribe[1]();
    assert.equal(intervalsCleared, 0);
    unsubscribe[2]();
    assert.equal(intervalsCleared, 1);
    await api.createNote({ title: 'Test', content: 'Test' });
    await api.fetchNotes(50);
    assert.equal(calls.filter((call) => call.url.includes('/notes?')).length, 2);
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.setInterval = originalSetInterval;
    globalThis.clearInterval = originalClearInterval;
  }
});
