"""Repository for elder personal notes and reminders (hybrid in-memory & MongoDB)."""

from datetime import datetime, timezone
import uuid
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.repositories.storage_errors import StorageUnavailable
from app.schemas.notes import ElderNoteOut

# In-memory storage for zero-database resilient demo mode
_MEMORY_NOTES: list[dict] = []


class NotesRepository:
    def __init__(self, db: AsyncIOMotorDatabase | None = None):
        self.db = db
        self.collection = db["elder_notes"] if db is not None else None

    async def create_note(
        self,
        title: str,
        content: str,
        category: str = "general",
        tags: list[str] | None = None,
        source: str = "voice_assistant",
        elder_id: str = "default_elder",
        reminder_at: datetime | None = None,
        is_task: bool = False,
    ) -> ElderNoteOut:
        now = datetime.now(timezone.utc)
        note_id = f"note-{uuid.uuid4().hex[:10]}"
        doc = {
            "note_id": note_id,
            "elder_id": elder_id,
            "title": title.strip(),
            "content": content.strip(),
            "category": category or "general",
            "tags": tags or [],
            "source": source,
            "created_at": now,
            "reminder_at": reminder_at,
            "is_task": is_task,
            "completed": False,
        }

        if self.collection is not None:
            try:
                await self.collection.insert_one(doc)
            except Exception as exc:
                raise StorageUnavailable() from exc
        else:
            doc['is_temporary'] = True
            _MEMORY_NOTES.insert(0, doc)

        return ElderNoteOut(**doc)

    async def list_notes(
        self,
        elder_id: str = "default_elder",
        limit: int = 50,
    ) -> list[ElderNoteOut]:
        memory_docs = [dict(d, is_temporary=True) for d in _MEMORY_NOTES if d.get("elder_id") == elder_id]
        if self.collection is not None:
            try:
                cursor = self.collection.find({"elder_id": elder_id}).sort("created_at", -1).limit(limit)
                docs = await cursor.to_list(length=limit)
                merged = {d["note_id"]: d for d in docs}
                def created_timestamp(note: ElderNoteOut) -> float:
                    value = note.created_at
                    return (value if value.tzinfo else value.replace(tzinfo=timezone.utc)).timestamp()

                return sorted((ElderNoteOut(**d) for d in merged.values()), key=created_timestamp, reverse=True)[:limit]
            except Exception as exc:
                raise StorageUnavailable() from exc
        return [ElderNoteOut(**d) for d in memory_docs][:limit]

    async def list_due_notes(self, elder_id: str = "default_elder") -> list[ElderNoteOut]:
        """Return currently due reminders."""
        now = datetime.now(timezone.utc)
        docs = [dict(d, is_temporary=True) for d in _MEMORY_NOTES if d.get("elder_id") == elder_id]
        if self.collection is not None:
            try:
                stored = await self.collection.find({
                    "elder_id": elder_id,
                    "completed": {"$ne": True},
                    "reminder_at": {"$ne": None, "$lte": now},
                }).to_list(length=None)
                merged = {d["note_id"]: d for d in stored}
                docs = list(merged.values())
            except Exception as exc:
                raise StorageUnavailable() from exc

        due: list[tuple[datetime, ElderNoteOut]] = []
        for doc in docs:
            reminder = doc.get("reminder_at")
            if not isinstance(reminder, datetime) or doc.get("completed"):
                continue
            instant = reminder.replace(tzinfo=timezone.utc) if reminder.tzinfo is None else reminder.astimezone(timezone.utc)
            if instant <= now:
                due.append((instant, ElderNoteOut(**doc)))
        due.sort(key=lambda item: item[0])
        return [item[1] for item in due]

    async def update_note(
        self,
        note_id: str,
        updates: dict,
        elder_id: str | None = "default_elder",
    ) -> ElderNoteOut | None:
        query = {"note_id": note_id} if elder_id is None else {"note_id": note_id, "elder_id": elder_id}
        if self.collection is not None:
            try:
                await self.collection.update_one(query, {"$set": updates})
                doc = await self.collection.find_one(query)
                if doc:
                    return ElderNoteOut(**doc)
                return None
            except Exception as exc:
                raise StorageUnavailable() from exc
        for doc in _MEMORY_NOTES:
            if doc.get("note_id") == note_id and (elder_id is None or doc.get("elder_id") == elder_id):
                doc.update(updates)
                return ElderNoteOut(**dict(doc, is_temporary=True))
        return None

    async def delete_note(
        self,
        note_id: str,
        elder_id: str | None = "default_elder",
    ) -> bool:
        query = {"note_id": note_id} if elder_id is None else {"note_id": note_id, "elder_id": elder_id}
        if self.collection is not None:
            try:
                res = await self.collection.delete_one(query)
                return res.deleted_count > 0
            except Exception as exc:
                raise StorageUnavailable() from exc

        global _MEMORY_NOTES
        initial_len = len(_MEMORY_NOTES)
        _MEMORY_NOTES = [
            n
            for n in _MEMORY_NOTES
            if not (n.get("note_id") == note_id and (elder_id is None or n.get("elder_id") == elder_id))
        ]
        return len(_MEMORY_NOTES) < initial_len
