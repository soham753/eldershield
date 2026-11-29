import type { ElderNote } from '../../services/api';

/** A changed reminder time is a new occurrence, even for the same note. */
export function reminderKey(note: ElderNote): string {
  return `${note.note_id}|${note.reminder_at}`;
}

export function nextUndismissedReminder(notes: ElderNote[], dismissed: string[]): ElderNote | undefined {
  return notes.find((note) => note.reminder_at && !note.completed && !dismissed.includes(reminderKey(note)));
}
