"""Repository for persistent ChatSession and ChatMessage records (MongoDB + in-memory fallback)."""

from datetime import datetime, timezone
from uuid import uuid4
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.repositories.storage_errors import StorageUnavailable
from app.schemas.analysis import LanguageCode, RiskLevel, ThreatIndicator
from app.schemas.chat import ChatMessageOut, ChatSessionOut
from app.core.timezones import as_utc

_MEMORY_SESSIONS: list[dict] = []
_MEMORY_MESSAGES: list[dict] = []


def _to_session_out(doc: dict) -> ChatSessionOut:
    return ChatSessionOut(
        chat_id=str(doc["_id"]),
        title=doc.get("title", "New Conversation"),
        language=doc.get("language", "en"),
        last_risk_level=doc.get("last_risk_level"),
        created_at=doc.get("created_at", datetime.now(timezone.utc)),
        updated_at=doc.get("updated_at", datetime.now(timezone.utc)),
    )


def _to_message_out(doc: dict) -> ChatMessageOut:
    return ChatMessageOut(
        message_id=str(doc["_id"]),
        chat_id=str(doc["chat_id"]),
        user_message=doc.get("user_message", ""),
        ai_response=doc.get("ai_response", ""),
        risk_level=doc.get("risk_level", "LOW_UNCERTAIN"),
        category=doc.get("category", "SAFE_CONVERSATION"),
        indicators=[ThreatIndicator(**i) for i in doc.get("indicators", [])],
        recommended_actions=doc.get("recommended_actions", []),
        providers_used=doc.get("providers_used", []),
        created_at=doc.get("created_at", datetime.now(timezone.utc)),
    )


class ChatsRepository:
    def __init__(self, db: AsyncIOMotorDatabase | None):
        self.db = db

    async def create_session(
        self,
        title: str = "New Conversation",
        language: LanguageCode = "en",
        chat_id: str | None = None,
    ) -> ChatSessionOut:
        now = datetime.now(timezone.utc)
        doc = {
            "_id": chat_id or uuid4().hex[:24],
            "title": title,
            "language": language,
            "last_risk_level": None,
            "created_at": now,
            "updated_at": now,
        }
        if self.db is not None:
            try:
                await self.db.chat_sessions.insert_one(doc)
                return _to_session_out(doc)
            except Exception as exc:
                raise StorageUnavailable() from exc
        _MEMORY_SESSIONS.insert(0, doc)
        return _to_session_out(doc)

    async def get_session(self, chat_id: str) -> ChatSessionOut | None:
        if self.db is not None:
            try:
                doc = await self.db.chat_sessions.find_one({"_id": chat_id})
                if doc:
                    return _to_session_out(doc)
                return None
            except Exception as exc:
                raise StorageUnavailable() from exc
        for d in _MEMORY_SESSIONS:
            if str(d["_id"]) == chat_id:
                return _to_session_out(d)
        return None

    async def list_sessions(self, limit: int = 30) -> list[ChatSessionOut]:
        if self.db is not None:
            try:
                docs = await self.db.chat_sessions.find().sort("updated_at", -1).limit(limit).to_list(length=limit)
                merged = {str(doc["_id"]): doc for doc in docs}
                ordered = sorted(merged.values(), key=lambda doc: as_utc(doc["updated_at"]), reverse=True)
                return [_to_session_out(d) for d in ordered[:limit]]
            except Exception as exc:
                raise StorageUnavailable() from exc
        sorted_mem = sorted(_MEMORY_SESSIONS, key=lambda d: d["updated_at"], reverse=True)
        return [_to_session_out(d) for d in sorted_mem[:limit]]

    async def update_session_meta(
        self,
        chat_id: str,
        title: str | None = None,
        last_risk_level: RiskLevel | None = None,
    ) -> ChatSessionOut | None:
        updates: dict = {"updated_at": datetime.now(timezone.utc)}
        if title is not None:
            updates["title"] = title
        if last_risk_level is not None:
            updates["last_risk_level"] = last_risk_level

        if self.db is not None:
            try:
                await self.db.chat_sessions.update_one({"_id": chat_id}, {"$set": updates})
                doc = await self.db.chat_sessions.find_one({"_id": chat_id})
                if doc:
                    return _to_session_out(doc)
                return None
            except Exception as exc:
                raise StorageUnavailable() from exc

        for d in _MEMORY_SESSIONS:
            if str(d["_id"]) == chat_id:
                d.update(updates)
                return _to_session_out(d)
        return None

    async def delete_session(self, chat_id: str) -> bool:
        deleted = False
        if self.db is not None:
            try:
                res = await self.db.chat_sessions.delete_one({"_id": chat_id})
                await self.db.chat_messages.delete_many({"chat_id": chat_id})
                deleted = res.deleted_count > 0
                return deleted
            except Exception as exc:
                raise StorageUnavailable() from exc

        global _MEMORY_SESSIONS, _MEMORY_MESSAGES
        before = len(_MEMORY_SESSIONS)
        _MEMORY_SESSIONS = [d for d in _MEMORY_SESSIONS if str(d["_id"]) != chat_id]
        _MEMORY_MESSAGES = [m for m in _MEMORY_MESSAGES if str(m["chat_id"]) != chat_id]
        return deleted or (len(_MEMORY_SESSIONS) < before)

    async def save_message(
        self,
        chat_id: str,
        user_message: str,
        ai_response: str,
        risk_level: RiskLevel = "LOW_UNCERTAIN",
        category: str = "SAFE_CONVERSATION",
        indicators: list[ThreatIndicator] | None = None,
        recommended_actions: list[str] | None = None,
        providers_used: list[str] | None = None,
    ) -> ChatMessageOut:
        now = datetime.now(timezone.utc)
        doc = {
            "_id": uuid4().hex[:24],
            "chat_id": chat_id,
            "user_message": user_message,
            "ai_response": ai_response,
            "risk_level": risk_level,
            "category": category,
            "indicators": [i.model_dump() for i in (indicators or [])],
            "recommended_actions": recommended_actions or [],
            "providers_used": providers_used or [],
            "created_at": now,
        }
        if self.db is not None:
            try:
                await self.db.chat_messages.insert_one(doc)
                await self.update_session_meta(chat_id=chat_id, last_risk_level=risk_level)
                return _to_message_out(doc)
            except Exception as exc:
                raise StorageUnavailable() from exc

        _MEMORY_MESSAGES.append(doc)
        await self.update_session_meta(chat_id=chat_id, last_risk_level=risk_level)
        return _to_message_out(doc)

    async def list_messages(self, chat_id: str, limit: int = 30) -> list[ChatMessageOut]:
        if self.db is not None:
            try:
                docs = (
                    await self.db.chat_messages.find({"chat_id": chat_id})
                    .sort("created_at", -1)
                    .limit(limit)
                    .to_list(length=limit)
                )
                merged = {str(doc["_id"]): doc for doc in docs}
                ordered = sorted(merged.values(), key=lambda doc: as_utc(doc["created_at"]))
                return [_to_message_out(d) for d in ordered[-limit:]]
            except Exception as exc:
                raise StorageUnavailable() from exc

        filtered = [m for m in _MEMORY_MESSAGES if str(m["chat_id"]) == chat_id]
        filtered.sort(key=lambda m: m["created_at"])
        return [_to_message_out(m) for m in filtered[-limit:]]
