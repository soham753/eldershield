import asyncio
from datetime import datetime, timedelta, timezone

from app.repositories.local_database import LocalDatabase
from app.repositories.notes import NotesRepository
from app.repositories.medicines import MedicinesRepository
from app.repositories.contacts import ContactsRepository
from app.repositories.chats import ChatsRepository
from app.repositories.scam_checks import ScamChecksRepository
from app.schemas.analysis import ScamAnalysisResult
from app.schemas.contacts import TrustedContactCreate
from app.schemas.routine import MedicineIntakeCreate


def test_records_survive_reopening_local_database(tmp_path, monkeypatch):
    path = tmp_path / 'elder.sqlite3'
    async def exercise():
        db = LocalDatabase(path)
        note = await NotesRepository(db).create_note('Synthetic note', 'Details', reminder_at=datetime.now(timezone.utc) - timedelta(minutes=1))
        medicine = await MedicinesRepository(db).log_intake(MedicineIntakeCreate(medicine_name='Synthetic medicine', slot='morning'))
        contact = await ContactsRepository(db).create_contact(TrustedContactCreate(display_name='Synthetic contact', contact_value='+911111111111', consent_status='granted'))
        session = await ChatsRepository(db).create_session('Synthetic chat')
        await ChatsRepository(db).save_message(session.chat_id, 'Hello', 'Hi')
        check = ScamAnalysisResult(transcript='Synthetic OTP test', risk_level='HIGH', category='OTP_SCAM', explanation='Never share an OTP.')
        check_id = await ScamChecksRepository(db).save_check(check, input_mode='text')
        # Discard the in-process caches so this exercises only persisted data.
        for name in ('app.repositories.medicines._MEMORY_INTAKES', 'app.repositories.chats._MEMORY_SESSIONS', 'app.repositories.chats._MEMORY_MESSAGES', 'app.repositories.scam_checks._MEMORY_CHECKS', 'app.repositories.contacts._MEMORY_CONTACTS'):
            monkeypatch.setattr(name, [])
        reopened = LocalDatabase(path)
        assert (await NotesRepository(reopened).list_notes())[0].note_id == note.note_id
        assert not (await NotesRepository(reopened).list_notes())[0].is_temporary
        assert any(item.note_id == note.note_id for item in await NotesRepository(reopened).list_due_notes())
        assert any(medicine.medicine_name in slot.taken_medicines for slot in (await MedicinesRepository(reopened).get_daily_routine()).slots)
        assert (await ContactsRepository(reopened).get_contact(contact.id))['display_name'] == 'Synthetic contact'
        assert (await ChatsRepository(reopened).list_messages(session.chat_id))[0].user_message == 'Hello'
        assert (await ScamChecksRepository(reopened).get_check(check_id)).risk_level == 'HIGH'
        assert await NotesRepository(reopened).delete_note(note.note_id)
        assert not await NotesRepository(LocalDatabase(path)).list_notes()
    asyncio.run(exercise())
