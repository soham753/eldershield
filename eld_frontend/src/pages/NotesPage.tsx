import { useCallback, useEffect, useState } from 'react';
import { Bell, CalendarDays, CheckCircle2, FileText, Trash2 } from 'lucide-react';
import { MarkdownView } from '../components/common/MarkdownView';
import { createNote, deleteNote, fetchNotes, updateNote, type ElderNote } from '../services/api';

export function NotesPage({ mode }: { mode: 'notes' | 'schedule' }) {
  const isSchedule = mode === 'schedule';
  const [items, setItems] = useState<ElderNote[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [reminder, setReminder] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    try { setItems(await fetchNotes()); setError(''); }
    catch { setError('Could not load your items. Please try again.'); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh, mode]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim() || (isSchedule && !reminder)) return;
    setSaving(true);
    try {
      await createNote({ title: title.trim(), content: content.trim() || title.trim(), category: 'reminder', is_task: isSchedule, reminder_at: reminder ? new Date(reminder).toISOString() : null });
      setTitle(''); setContent(''); setReminder(''); await refresh();
    } catch { setError('Could not save. Please try again.'); }
    finally { setSaving(false); }
  };

  const editReminder = async (item: ElderNote, value: string) => {
    try { await updateNote(item.note_id, { reminder_at: value ? new Date(value).toISOString() : null }); await refresh(); }
    catch { setError('Could not update the reminder.'); }
  };

  const displayed = items.filter((item) => isSchedule ? item.is_task || item.reminder_at : !item.is_task);
  return <>
    <div className="top"><div><h1>{isSchedule ? 'Schedule' : 'Notes'}</h1><p>{isSchedule ? 'Your tasks and note reminders in one place.' : 'Keep important details and add a reminder when needed.'}</p></div></div>
    <div className="grid g2" style={{ alignItems: 'start' }}>
      <section className="card">
        <h2>{isSchedule ? 'Add a task' : 'Create a note'}</h2>
        <form onSubmit={save} className="flex flex-col gap-4">
          <label className="font-semibold">{isSchedule ? 'Task' : 'Title'}<input className="note-field" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={150} placeholder={isSchedule ? 'e.g. Call the clinic' : 'e.g. Doctor’s advice'} /></label>
          <label className="font-semibold">Details <span className="text-mut font-normal">(optional)</span><textarea className="note-field" value={content} onChange={(e) => setContent(e.target.value)} maxLength={2000} rows={3} placeholder="Add a little more detail" /></label>
          <label className="font-semibold">{isSchedule ? 'Date and time' : 'Reminder (optional)'}<input className="note-field" type="datetime-local" value={reminder} onChange={(e) => setReminder(e.target.value)} required={isSchedule} /></label>
          <p className="text-sm text-mut">Reminders appear in the app while it is open. They do not send messages or background alerts.</p>
          <button className="btn b-blue" disabled={saving}>{saving ? 'Saving…' : isSchedule ? 'Save task' : 'Save note'}</button>
        </form>
      </section>
      <section className="card"><h2>{isSchedule ? 'Tasks & reminders' : 'Your notes'}</h2>
        {error && <p role="alert" className="text-bad">{error} <button type="button" onClick={refresh} className="underline">Retry</button></p>}
        {!displayed.length && !error && <p className="routine-empty">{isSchedule ? 'No tasks or reminders yet. Add one here or ask the assistant.' : 'No notes yet. Create one here or ask the assistant to remember something.'}</p>}
        <div className="flex flex-col gap-3">{displayed.map((item) => <article key={item.note_id} className="note-item">
          <div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2">{item.is_task ? <CalendarDays size={19} /> : <FileText size={19} />}<strong>{item.title}</strong></div><div className="text-mut mt-2 text-sm"><MarkdownView content={item.content} /></div></div><button type="button" aria-label={`Delete ${item.title}`} onClick={async () => { try { await deleteNote(item.note_id); await refresh(); } catch { setError('Could not delete item.'); } }}><Trash2 size={19} /></button></div>
          {item.reminder_at && <p className="note-reminder"><Bell size={16} /> {new Date(item.reminder_at).toLocaleString()}</p>}
          <label className="note-reminder-label">{item.reminder_at ? 'Change reminder' : 'Set reminder'}<input type="datetime-local" onChange={(e) => void editReminder(item, e.target.value)} /></label>
          {item.reminder_at && <button type="button" className="text-sm text-blue underline" onClick={() => void editReminder(item, '')}>Remove reminder</button>}
          {item.is_task && <button type="button" className="btn b-line" onClick={async () => { try { await updateNote(item.note_id, { completed: !item.completed }); await refresh(); } catch { setError('Could not update task.'); } }}><CheckCircle2 size={18} />{item.completed ? 'Completed — undo' : 'Mark completed'}</button>}
        </article>)}</div>
      </section>
    </div>
  </>;
}
