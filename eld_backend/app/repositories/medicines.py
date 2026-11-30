"""Repository for medicine schedules and daily senior intake logs with MongoDB persistence."""

from datetime import datetime, time, timedelta, timezone
from uuid import uuid4
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.repositories.storage_errors import StorageUnavailable
from app.core.timezones import as_utc, get_timezone, utc_now
from app.schemas.routine import (
    DailyRoutineResponse,
    DailySlotStatus,
    MedicineIntakeCreate,
    MedicineIntakeRecord,
    MedicineScheduleItem,
    MedicineScheduleCreate,
    MedicineSlot,
)

# In-memory store for medicine schedules (no dummy data)
_DEFAULT_SCHEDULE: list[dict] = []

_MEMORY_INTAKES: list[dict] = []


class MedicinesRepository:
    def __init__(self, db: AsyncIOMotorDatabase | None = None):
        self.db = db

    async def add_schedule(self, payload: MedicineScheduleCreate) -> dict:
        name = payload.name.strip()
        if not name:
            raise ValueError('Medicine name is required')
        if self.db is not None:
            try:
                existing = await self.db.medicine_schedules.find(
                    {'elder_id': payload.elder_id, 'slot': payload.slot, 'is_active': True}
                ).to_list(length=None)
            except Exception as exc:
                raise StorageUnavailable() from exc
        else:
            existing = [
                item
                for item in _DEFAULT_SCHEDULE
                if item.get('elder_id') == payload.elder_id and item.get('slot') == payload.slot
            ]
        if any(item.get('name', '').strip().casefold() == name.casefold() for item in existing):
            raise ValueError('This medicine is already scheduled for that time of day')
        doc = {'_id': uuid4().hex[:24], 'elder_id': payload.elder_id, 'name': name, 'slot': payload.slot, 'is_active': True}
        if self.db is not None:
            try:
                await self.db.medicine_schedules.insert_one(doc)
            except Exception as exc:
                raise StorageUnavailable() from exc
        else:
            _DEFAULT_SCHEDULE.append(doc)
        return {'id': str(doc['_id']), 'name': name, 'slot': payload.slot}

    async def log_intake(self, payload: MedicineIntakeCreate) -> MedicineIntakeRecord:
        now = payload.taken_at or datetime.now(timezone.utc)
        doc = {
            "_id": uuid4().hex[:24],
            "elder_id": payload.elder_id,
            "medicine_name": payload.medicine_name.strip(),
            "slot": payload.slot,
            "taken_at": now,
            "notes": payload.notes,
        }

        if self.db is not None:
            try:
                await self.db.medicine_intakes.insert_one(doc)
            except Exception as exc:
                raise StorageUnavailable() from exc

        else:
            _MEMORY_INTAKES.insert(0, doc)

        return MedicineIntakeRecord(
            id=str(doc["_id"]),
            elder_id=doc["elder_id"],
            medicine_name=doc["medicine_name"],
            slot=doc["slot"],
            taken_at=doc["taken_at"],
            notes=doc.get("notes"),
        )

    async def get_daily_routine(self, elder_id: str = "default_elder", date_str: str | None = None, timezone_name: str = "UTC") -> DailyRoutineResponse:
        user_tz = get_timezone(timezone_name)
        today_date = date_str or utc_now().astimezone(user_tz).strftime("%Y-%m-%d")

        # Get schedule
        schedule_items = [item for item in _DEFAULT_SCHEDULE if item.get('elder_id', elder_id) == elder_id]
        if self.db is not None:
            try:
                docs = await self.db.medicine_schedules.find({"elder_id": elder_id, "is_active": True}).to_list(length=50)
                schedule_items = docs
            except Exception as exc:
                raise StorageUnavailable() from exc

        # Group schedule by slots
        slot_map: dict[MedicineSlot, list[str]] = {
            "morning": [],
            "afternoon": [],
            "evening": [],
            "night": [],
        }
        for item in schedule_items:
            slot: MedicineSlot = item.get("slot", "morning")
            slot_map[slot].append(item["name"])

        # Translate the user's local day to UTC for the database query.
        day = datetime.strptime(today_date, "%Y-%m-%d").date()
        day_start = datetime.combine(day, time.min, tzinfo=user_tz).astimezone(timezone.utc)
        day_end = datetime.combine(day + timedelta(days=1), time.min, tzinfo=user_tz).astimezone(timezone.utc)
        intakes = _MEMORY_INTAKES
        if self.db is not None:
            try:
                docs = await self.db.medicine_intakes.find({
                    "elder_id": elder_id,
                    "taken_at": {"$gte": day_start, "$lt": day_end},
                }).to_list(length=None)
                merged = {str(doc["_id"]): doc for doc in docs}
                intakes = list(merged.values())
            except Exception as exc:
                raise StorageUnavailable() from exc

        slot_intakes: dict[str, list[dict]] = {}
        for log in intakes:
            if log.get("elder_id") != elder_id:
                continue
            taken_at = log["taken_at"]
            if isinstance(taken_at, datetime):
                log_date = as_utc(taken_at).astimezone(user_tz).strftime("%Y-%m-%d")
            else:
                log_date = str(taken_at)[:10]
            if log_date == today_date:
                slot_intakes.setdefault(log["slot"], []).append(log)

        slots_status: list[DailySlotStatus] = []
        labels = {
            "morning": "Morning (સવાર / सुबह)",
            "afternoon": "Afternoon (બપોર / दोपहर)",
            "evening": "Evening (સાંજ / शाम)",
            "night": "Night (રાત / रात)",
        }

        completed = 0
        total = 0

        for slot_key in ["morning", "afternoon", "evening", "night"]:
            meds = slot_map[slot_key]  # type: ignore[index]
            logs = slot_intakes.get(slot_key, [])
            taken_names = {str(item.get("medicine_name", "")).strip().casefold() for item in logs}
            recorded_names = list(dict.fromkeys(item["medicine_name"] for item in logs))
            is_taken = all(name.strip().casefold() in taken_names for name in meds) if meds else bool(logs)
            latest = max(logs, key=lambda item: as_utc(item["taken_at"])) if logs else None
            if meds:
                total += 1
                if is_taken:
                    completed += 1
            elif is_taken:
                total += 1
                completed += 1

            slots_status.append(
                DailySlotStatus(
                    slot=slot_key,  # type: ignore[arg-type]
                    label=labels[slot_key],
                    medicines=meds if meds else recorded_names,
                    taken_medicines=[name for name in meds if name.strip().casefold() in taken_names] if meds else recorded_names,
                    is_taken=is_taken,
                    taken_at=latest["taken_at"] if latest else None,
                )
            )

        pct = int((completed / total * 100)) if total > 0 else 0

        return DailyRoutineResponse(
            date=today_date,
            elder_id=elder_id,
            slots=slots_status,
            total_slots=total,
            completed_slots=completed,
            adherence_percentage=pct,
        )
