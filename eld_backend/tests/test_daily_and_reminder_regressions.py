import asyncio
from datetime import datetime, timedelta, timezone

from fastapi.testclient import TestClient

from app.main import app
from app.repositories.medicines import MedicinesRepository, _MEMORY_INTAKES, _DEFAULT_SCHEDULE
from app.repositories.notes import NotesRepository, _MEMORY_NOTES
from app.repositories.checkins import CheckInsRepository, _MEMORY_CHECKINS
from app.schemas.routine import MedicineIntakeCreate


def test_slot_is_complete_only_when_every_scheduled_medicine_was_recorded():
    async def exercise():
        _DEFAULT_SCHEDULE.extend([{'name': 'Synthetic A', 'slot': 'morning'}, {'name': 'Synthetic B', 'slot': 'morning'}])
        repo = MedicinesRepository(None)
        await repo.log_intake(MedicineIntakeCreate(elder_id='multi-medicine-test', medicine_name='Synthetic A', slot='morning'))
        morning = (await repo.get_daily_routine('multi-medicine-test')).slots[0]
        assert not morning.is_taken
        assert morning.taken_medicines == ['Synthetic A']
        await repo.log_intake(MedicineIntakeCreate(elder_id='multi-medicine-test', medicine_name='Synthetic B', slot='morning'))
        morning = (await repo.get_daily_routine('multi-medicine-test')).slots[0]
        assert morning.is_taken and morning.taken_medicines == ['Synthetic A', 'Synthetic B']
    try:
        asyncio.run(exercise())
    finally:
        _DEFAULT_SCHEDULE[:] = [doc for doc in _DEFAULT_SCHEDULE if not doc['name'].startswith('Synthetic ')]
        _MEMORY_INTAKES[:] = [doc for doc in _MEMORY_INTAKES if doc.get('elder_id') != 'multi-medicine-test']


def test_daily_routine_queries_the_requested_day_not_first_100_records():
    now = datetime.now(timezone.utc)
    elder = "daily-query-regression"
    old = [{"_id": str(i), "elder_id": elder, "medicine_name": "Old", "slot": "evening", "taken_at": now - timedelta(days=5)} for i in range(100)]
    current = {"_id": "current", "elder_id": elder, "medicine_name": "Today", "slot": "morning", "taken_at": now}
    queries = []

    class Cursor:
        def __init__(self, docs):
            self.docs = docs

        async def to_list(self, length):
            return self.docs if length is None else self.docs[:length]

    class Collection:
        def __init__(self, docs):
            self.docs = docs

        def find(self, query):
            queries.append(query)
            span = query.get("taken_at")
            return Cursor([d for d in self.docs if not span or span["$gte"] <= d["taken_at"] < span["$lt"]])

    class Database:
        medicine_schedules = Collection([])
        medicine_intakes = Collection(old + [current])

    result = asyncio.run(MedicinesRepository(Database()).get_daily_routine(elder))
    assert next(slot for slot in result.slots if slot.slot == "morning").is_taken
    assert any("taken_at" in query for query in queries)
    assert TestClient(app).get("/api/v1/routine?date=not-a-date").status_code == 422


def test_due_reminder_is_found_even_when_more_than_100_newer_notes_exist():
    async def exercise():
        repo = NotesRepository(None)
        old = await repo.create_note("Older due reminder", "Test", elder_id="due-regression", reminder_at=datetime.now(timezone.utc) - timedelta(minutes=1))
        for index in range(101):
            await repo.create_note(f"newer {index}", "Test", elder_id="due-regression")
        assert old.note_id not in [item.note_id for item in await repo.list_notes(elder_id="due-regression", limit=100)]
        assert old.note_id in [item.note_id for item in await repo.list_due_notes(elder_id="due-regression")]
        await repo.update_note(old.note_id, {"completed": True}, elder_id="due-regression")
        assert not await repo.list_due_notes(elder_id="due-regression")

    try:
        asyncio.run(exercise())
    finally:
        _MEMORY_NOTES[:] = [doc for doc in _MEMORY_NOTES if doc.get("elder_id") != "due-regression"]
        _MEMORY_INTAKES[:] = [doc for doc in _MEMORY_INTAKES if doc.get("elder_id") != "daily-query-regression"]


def test_local_day_changes_at_midnight_in_india(monkeypatch):
    now = datetime(2026, 11, 28, 19, 0, tzinfo=timezone.utc)  # 00:30 on 29 Nov in India
    monkeypatch.setattr("app.repositories.checkins.utc_now", lambda: now)
    monkeypatch.setattr("app.repositories.medicines.utc_now", lambda: now)
    elder = "timezone-regression"
    yesterday = datetime(2026, 11, 28, 18, 20, tzinfo=timezone.utc)  # 23:50 local
    today = datetime(2026, 11, 28, 18, 40, tzinfo=timezone.utc)  # 00:10 local
    _MEMORY_CHECKINS.append({"_id": "previous", "elder_id": elder, "checkin_time": yesterday})

    async def exercise():
        checkins = CheckInsRepository(None)
        medicines = MedicinesRepository(None)
        await medicines.log_intake(MedicineIntakeCreate(elder_id=elder, medicine_name="Previous", slot="morning", taken_at=yesterday))
        assert not (await checkins.get_status(elder, "Asia/Kolkata")).checked_in_today
        before = await medicines.get_daily_routine(elder, timezone_name="Asia/Kolkata")
        assert before.date == "2026-11-29"
        assert not next(slot for slot in before.slots if slot.slot == "morning").is_taken
        _MEMORY_CHECKINS.append({"_id": "current", "elder_id": elder, "checkin_time": today})
        await medicines.log_intake(MedicineIntakeCreate(elder_id=elder, medicine_name="Current", slot="morning", taken_at=today))
        assert (await checkins.get_status(elder, "Asia/Kolkata")).checked_in_today
        after = await medicines.get_daily_routine(elder, timezone_name="Asia/Kolkata")
        assert next(slot for slot in after.slots if slot.slot == "morning").is_taken

    try:
        asyncio.run(exercise())
    finally:
        _MEMORY_CHECKINS[:] = [item for item in _MEMORY_CHECKINS if item.get("elder_id") != elder]
        _MEMORY_INTAKES[:] = [item for item in _MEMORY_INTAKES if item.get("elder_id") != elder]
    assert TestClient(app).get("/api/v1/checkin/status?timezone=not-a-zone").status_code == 422
    assert TestClient(app).get("/api/v1/routine?timezone=not-a-zone").status_code == 422


def test_daily_query_uses_timezone_daylight_saving_boundaries():
    queries = []

    class Cursor:
        async def to_list(self, length):
            return []

    class Collection:
        def find(self, query):
            queries.append(query)
            return Cursor()

    class Database:
        medicine_schedules = Collection()
        medicine_intakes = Collection()

    asyncio.run(MedicinesRepository(Database()).get_daily_routine("dst-test", "2026-03-08", "America/New_York"))
    span = next(query["taken_at"] for query in queries if "taken_at" in query)
    assert span["$lt"] - span["$gte"] == timedelta(hours=23)


def test_due_reminders_endpoint_returns_due_notes():
    client = TestClient(app)
    response = client.post("/api/v1/notes", json={
        "title": "Endpoint reminder",
        "content": "Synthetic data",
        "reminder_at": (datetime.now(timezone.utc) - timedelta(minutes=1)).isoformat(),
    })
    assert response.status_code == 201
    note_id = response.json()["note_id"]
    try:
        result = client.get("/api/v1/notes/due")
        assert result.status_code == 200
        assert any(note["note_id"] == note_id for note in result.json())
    finally:
        client.delete(f"/api/v1/notes/{note_id}")
