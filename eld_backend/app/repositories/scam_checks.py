"""Repository for scam_checks with MongoDB persistence and graceful in-memory fallback."""

from datetime import datetime, timezone
from uuid import uuid4
from app.core.timezones import as_utc
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.repositories.storage_errors import StorageUnavailable
from app.schemas.analysis import (
    HistoryItemSummary,
    InputMode,
    ScamAnalysisResult,
    ThreatIndicator,
)

# In-memory fallback store when MongoDB is unavailable
_MEMORY_CHECKS: list[dict] = []


def _to_summary(doc: dict) -> HistoryItemSummary:
    transcript = doc.get("transcript") or ""
    preview = transcript[:140] + ("..." if len(transcript) > 140 else "")
    return HistoryItemSummary(
        id=str(doc["_id"]),
        transcript_preview=preview,
        language=doc.get("language", "en"),
        input_mode=doc.get("input_mode", "text"),
        risk_level=doc.get("risk_level", "LOW_UNCERTAIN"),
        category=doc.get("category", "GENERAL_INQUIRY"),
        explanation=doc.get("explanation", ""),
        indicators=[ThreatIndicator(**i) for i in doc.get("indicators", [])],
        recommended_actions=doc.get("recommended_actions", []),
        model_assisted=bool(doc.get("model_assisted", False)),
        created_at=doc.get("created_at", datetime.now(timezone.utc)),
    )


class ScamChecksRepository:
    def __init__(self, db: AsyncIOMotorDatabase | None):
        self.db = db

    async def save_check(
        self,
        result: ScamAnalysisResult,
        input_mode: InputMode,
        session_id: str | None = None,
    ) -> str:
        doc = {
            "session_id": session_id,
            "transcript": result.transcript,
            "language": result.language,
            "input_mode": input_mode,
            "risk_level": result.risk_level,
            "category": result.category,
            "indicators": [i.model_dump() for i in result.indicators],
            "explanation": result.explanation,
            "recommended_actions": result.recommended_actions,
            "model_assisted": result.model_assisted,
            "limitations": result.limitations,
            "created_at": datetime.now(timezone.utc),
        }
        if self.db is not None:
            try:
                res = await self.db.scam_checks.insert_one(doc)
                return str(res.inserted_id)
            except Exception as exc:
                raise StorageUnavailable() from exc

        doc["_id"] = uuid4().hex[:24]
        _MEMORY_CHECKS.insert(0, doc)
        return doc["_id"]

    async def list_checks(self, limit: int = 20, risk_level: str | None = None) -> tuple[list[HistoryItemSummary], int]:
        if self.db is not None:
            try:
                query = {"risk_level": risk_level} if risk_level else {}
                total = await self.db.scam_checks.count_documents(query)
                cursor = self.db.scam_checks.find(query).sort("created_at", -1).limit(limit)
                docs = await cursor.to_list(length=limit)
                merged = {str(doc['_id']): doc for doc in docs}
                ordered = sorted(merged.values(), key=lambda doc: as_utc(doc['created_at']), reverse=True)
                return [_to_summary(d) for d in ordered[:limit]], total
            except Exception as exc:
                raise StorageUnavailable() from exc

        filtered = [d for d in _MEMORY_CHECKS if not risk_level or d.get("risk_level") == risk_level]
        return [_to_summary(d) for d in filtered[:limit]], len(filtered)

    async def get_check(self, check_id: str) -> HistoryItemSummary | None:
        if self.db is not None and ObjectId.is_valid(check_id):
            try:
                doc = await self.db.scam_checks.find_one({"_id": ObjectId(check_id)})
                if doc:
                    return _to_summary(doc)
                return None
            except Exception as exc:
                raise StorageUnavailable() from exc

        if self.db is not None:
            return None
        for d in _MEMORY_CHECKS:
            if str(d["_id"]) == check_id:
                return _to_summary(d)
        return None
