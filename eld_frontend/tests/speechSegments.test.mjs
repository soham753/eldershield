import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/voice/speechSegments.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { splitSpeechText } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);

test('splits long multilingual responses without losing words or exceeding the API limit', () => {
  const text = ('Hello નમસ્તે வணக்கம் 👋 नमस्ते. ').repeat(200).trim();
  const segments = splitSpeechText(text);
  assert.ok(segments.length > 1);
  assert.ok(segments.every((segment) => segment.length <= 1200));
  assert.equal(segments.join(' '), text);
});

test('splits a long word and preserves Unicode characters', () => {
  const text = 'a'.repeat(1199) + '😀' + 'b'.repeat(1500);
  const segments = splitSpeechText(text);
  assert.ok(segments.every((segment) => segment.length <= 1200));
  assert.equal(segments.join(''), text);
});

test('empty speech yields no segments', () => {
  assert.deepEqual(splitSpeechText('   '), []);
});

test('prefers a sentence boundary and keeps speech segments short', () => {
  const first = 'A'.repeat(150) + '.';
  const text = `${first} ${'Words '.repeat(80).trim()}`;
  const segments = splitSpeechText(text);
  assert.equal(segments[0], first);
  assert.ok(segments.every((segment) => segment.length <= 260));
  assert.equal(segments.join(' '), text);
});

test('keeps an Indic combining mark with its base character', () => {
  const text = 'a'.repeat(1199) + 'कि' + 'b'.repeat(10);
  const segments = splitSpeechText(text);
  assert.ok(segments.every((segment) => segment.length <= 1200));
  assert.equal(segments.join(''), text);
  assert.ok(segments.every((segment) => !/^\p{M}/u.test(segment)));
});
