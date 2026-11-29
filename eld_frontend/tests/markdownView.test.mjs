import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ts from 'typescript';

const source = await readFile(new URL('../src/components/common/MarkdownView.tsx', import.meta.url), 'utf8');
let code = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
for (const dependency of ['react/jsx-runtime', 'react-markdown', 'remark-gfm']) {
  code = code.replace(`from "${dependency}"`, `from "${import.meta.resolve(dependency)}"`).replace(`from '${dependency}'`, `from '${import.meta.resolve(dependency)}'`);
}
const { MarkdownView } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('renders Markdown formatting, nested lists and tables', () => {
  const html = renderToStaticMarkup(React.createElement(MarkdownView, { content: '# Safety\n\n**Important**\n\n- First\n  - Second\n\n| Item | Value |\n| --- | --- |\n| Time | 9 AM |' }));
  assert.match(html, /<h1>Safety<\/h1>/);
  assert.match(html, /<strong>Important<\/strong>/);
  assert.match(html, /<ul>[\s\S]*<ul>/);
  assert.match(html, /<table>/);
});

test('does not execute raw HTML, unsafe links or remote images', () => {
  const html = renderToStaticMarkup(React.createElement(MarkdownView, { content: '<script>alert(1)</script>\n\n[bad](javascript:alert)\n\n![photo](https://example.com/tracking.png)' }));
  assert.doesNotMatch(html, /<script|href="javascript:|<img/i);
  assert.match(html, /photo/);
});
