import asyncio

from app.repositories.notes import NotesRepository, _MEMORY_NOTES


def test_note_remains_visible_after_a_failed_database_write():
    class Cursor:
        def sort(self, *args):
            return self

        def limit(self, *args):
            return self

        async def to_list(self, **kwargs):
            return []

    class Collection:
        async def insert_one(self, doc):
            raise RuntimeError("database temporarily unavailable")

        def find(self, *args):
            return Cursor()

    class Database:
        def __getitem__(self, name):
            return Collection()

    async def exercise():
        repo = NotesRepository(Database())
        note = await repo.create_note("Fallback test", "Remember this", elder_id="fallback-test")
        notes = await repo.list_notes(elder_id="fallback-test")
        assert [item.note_id for item in notes] == [note.note_id]

    try:
        asyncio.run(exercise())
    finally:
        _MEMORY_NOTES[:] = [doc for doc in _MEMORY_NOTES if doc.get("elder_id") != "fallback-test"]
