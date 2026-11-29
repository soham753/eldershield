"""Repository for elder personal notes and reminders (hybrid in-memory & MongoDB)."""

from datetime import datetime, timezone
import uuid
from motor.motor_asyncio import AsyncIOMotorDatabase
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
            except Exception:
                _MEMORY_NOTES.insert(0, doc)
        else:
            _MEMORY_NOTES.insert(0, doc)

        return ElderNoteOut(**doc)

    async def list_notes(
        self,
        elder_id: str = "default_elder",
        limit: int = 50,
    ) -> list[ElderNoteOut]:
        if self.collection is not None:
            try:
                cursor = self.collection.find({"elder_id": elder_id}).sort("created_at", -1).limit(limit)
                docs = await cursor.to_list(length=limit)
                return [ElderNoteOut(**d) for d in docs]
            except Exception:
                pass
        return [ElderNoteOut(**d) for d in _MEMORY_NOTES if d.get("elder_id") == elder_id][:limit]

    async def update_note(self, note_id: str, updates: dict, elder_id: str = "default_elder") -> ElderNoteOut | None:
        if self.collection is not None:
            try:
                await self.collection.update_one({"note_id": note_id, "elder_id": elder_id}, {"$set": updates})
                doc = await self.collection.find_one({"note_id": note_id, "elder_id": elder_id})
                if doc:
                    return ElderNoteOut(**doc)
            except Exception:
                pass
        for doc in _MEMORY_NOTES:
            if doc.get("note_id") == note_id and doc.get("elder_id") == elder_id:
                doc.update(updates)
                return ElderNoteOut(**doc)
        return None

    async def delete_note(
        self,
        note_id: str,
        elder_id: str = "default_elder",
    ) -> bool:
        if self.collection is not None:
            try:
                res = await self.collection.delete_one({"note_id": note_id, "elder_id": elder_id})
                if res.deleted_count > 0:
                    return True
            except Exception:
                pass

        global _MEMORY_NOTES
        initial_len = len(_MEMORY_NOTES)
        _MEMORY_NOTES = [n for n in _MEMORY_NOTES if not (n.get("note_id") == note_id and n.get("elder_id") == elder_id)]
        return len(_MEMORY_NOTES) < initial_len
