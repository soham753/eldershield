import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';

const source = await readFile(new URL('../src/features/reminders/dueReminder.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { nextUndismissedReminder, reminderKey } = await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);

test('a rescheduled reminder is not hidden by dismissal of its previous time', () => {
  const old = { note_id: 'one', reminder_at: '2030-01-01T09:00:00Z', completed: false };
  const updated = { ...old, reminder_at: '2030-01-01T10:00:00Z' };
  const dismissed = [reminderKey(old)];
  assert.equal(nextUndismissedReminder([old], dismissed), undefined);
  assert.equal(nextUndismissedReminder([updated], dismissed), updated);
  assert.equal(nextUndismissedReminder([{ ...updated, completed: true }], dismissed), undefined);
});
