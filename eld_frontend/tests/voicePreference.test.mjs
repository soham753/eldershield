import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/voice/voicePreference.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const load = (suffix) => import(`data:text/javascript;base64,${Buffer.from(code + `\n// ${suffix}`).toString('base64')}`);

test('voice preference survives a reload and falls back to session memory if storage fails', async () => {
  const values = new Map();
  globalThis.localStorage = { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
  const first = await load('first');
  first.saveVoiceVariant('alternate');
  const reloaded = await load('reloaded');
  assert.equal(reloaded.getVoiceVariant(), 'alternate');
  globalThis.localStorage = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  const blocked = await load('blocked');
  blocked.saveVoiceVariant('alternate');
  assert.equal(blocked.getVoiceVariant(), 'alternate');
});
