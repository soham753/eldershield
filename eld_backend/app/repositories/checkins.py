"""Repository for daily senior wellness check-ins with MongoDB persistence."""

from datetime import datetime, timezone, timedelta
from uuid import uuid4
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.schemas.checkin import CheckInStatusResponse, WellnessCheckInCreate, WellnessCheckInOut

# In-memory store for wellness check-ins (no dummy data)
_MEMORY_CHECKINS: list[dict] = []


class CheckInsRepository:
    def __init__(self, db: AsyncIOMotorDatabase | None = None):
        self.db = db

    async def log_checkin(self, payload: WellnessCheckInCreate) -> WellnessCheckInOut:
        now = datetime.now(timezone.utc)
        doc = {
            "_id": uuid4().hex[:24],
            "elder_id": payload.elder_id,
            "checkin_time": now,
            "mood": payload.mood,
            "reported_physical": payload.reported_physical,
            "alert_family_if_missed": payload.alert_family_if_missed,
            "notes": payload.notes,
        }

        if self.db is not None:
            try:
                await self.db.wellness_checkins.insert_one(doc)
            except Exception:
                pass

        _MEMORY_CHECKINS.insert(0, doc)

        return WellnessCheckInOut(
            id=str(doc["_id"]),
            elder_id=doc["elder_id"],
            checkin_time=doc["checkin_time"],
            mood=doc["mood"],
            reported_physical=doc["reported_physical"],
            alert_family_if_missed=doc.get("alert_family_if_missed", True),
            notes=doc.get("notes"),
        )

    async def get_status(self, elder_id: str = "default_elder") -> CheckInStatusResponse:
        today_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")

        checkins = _MEMORY_CHECKINS
        if self.db is not None:
            try:
                checkins = await self.db.wellness_checkins.find({"elder_id": elder_id}).sort("checkin_time", -1).to_list(length=10)
            except Exception:
                checkins = _MEMORY_CHECKINS

        elder_checkins = [c for c in checkins if c.get("elder_id") == elder_id]

        if not elder_checkins:
            return CheckInStatusResponse(
                checked_in_today=False,
                last_checkin_time=None,
                streak_days=0,
                status_message="No check-in recorded today. Tap Speak to say good morning to Kavach.",
            )

        last = elder_checkins[0]
        last_time = last["checkin_time"]
        last_date = last_time.strftime("%Y-%m-%d") if isinstance(last_time, datetime) else str(last_time)[:10]

        is_today = last_date == today_date

        dates = {c["checkin_time"].date() for c in elder_checkins if isinstance(c.get("checkin_time"), datetime)}
        day = datetime.now(timezone.utc).date()
        if day not in dates:
            day -= timedelta(days=1)
        streak = 0
        while day in dates:
            streak += 1
            day -= timedelta(days=1)
        return CheckInStatusResponse(
            checked_in_today=is_today,
            last_checkin_time=last_time,
            streak_days=streak,
            status_message="You checked in today. No family notification was sent." if is_today else "Please check in for today.",
        )
