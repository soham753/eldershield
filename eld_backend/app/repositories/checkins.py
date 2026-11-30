"""Repository for daily senior wellness check-ins with MongoDB persistence."""

from datetime import datetime, timezone, timedelta
from uuid import uuid4
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.repositories.storage_errors import StorageUnavailable
from app.core.timezones import as_utc, get_timezone, utc_now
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
            except Exception as exc:
                raise StorageUnavailable() from exc

        else:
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

    async def get_status(self, elder_id: str = "default_elder", timezone_name: str = "UTC") -> CheckInStatusResponse:
        user_tz = get_timezone(timezone_name)
        today = utc_now().astimezone(user_tz).date()

        checkins = _MEMORY_CHECKINS
        if self.db is not None:
            try:
                stored = await self.db.wellness_checkins.find({"elder_id": elder_id}).sort("checkin_time", -1).to_list(length=None)
                merged = {str(item["_id"]): item for item in stored}
                checkins = list(merged.values())
            except Exception as exc:
                raise StorageUnavailable() from exc

        elder_checkins = [c for c in checkins if c.get("elder_id") == elder_id]
        elder_checkins.sort(key=lambda c: as_utc(c["checkin_time"]), reverse=True)

        if not elder_checkins:
            return CheckInStatusResponse(
                checked_in_today=False,
                last_checkin_time=None,
                streak_days=0,
                status_message="No check-in recorded today. Tap Speak to say good morning to Kavach.",
            )

        last = elder_checkins[0]
        last_time = last["checkin_time"]
        last_date = as_utc(last_time).astimezone(user_tz).date()
        is_today = last_date == today

        dates = {as_utc(c["checkin_time"]).astimezone(user_tz).date() for c in elder_checkins if isinstance(c.get("checkin_time"), datetime)}
        day = today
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
