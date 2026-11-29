import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/voice/silenceDetector.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { createSilenceDetector } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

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
