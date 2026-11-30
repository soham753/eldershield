"""Repository for senior doctor appointments and clinic visits with MongoDB persistence."""

from datetime import datetime, timezone, timedelta
from uuid import uuid4
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.repositories.storage_errors import StorageUnavailable
from app.schemas.routine import DoctorAppointmentCreate, DoctorAppointmentOut
from app.core.timezones import as_utc

# In-memory store for doctor appointments (no dummy data)
_DEFAULT_APPOINTMENTS: list[dict] = []


class AppointmentsRepository:
    def __init__(self, db: AsyncIOMotorDatabase | None = None):
        self.db = db

    async def create_appointment(self, payload: DoctorAppointmentCreate) -> DoctorAppointmentOut:
        doc = {
            "_id": uuid4().hex[:24],
            "elder_id": payload.elder_id,
            "doctor_name": payload.doctor_name.strip(),
            "specialty": payload.specialty,
            "clinic_or_hospital": payload.clinic_or_hospital,
            "appointment_time": payload.appointment_time,
            "phone": payload.phone,
            "notes": payload.notes,
            "is_completed": False,
            "created_at": datetime.now(timezone.utc),
        }

        if self.db is not None:
            try:
                await self.db.doctor_appointments.insert_one(doc)
            except Exception as exc:
                raise StorageUnavailable() from exc

        else:
            _DEFAULT_APPOINTMENTS.insert(0, doc)

        return DoctorAppointmentOut(
            id=str(doc["_id"]),
            elder_id=doc["elder_id"],
            doctor_name=doc["doctor_name"],
            specialty=doc.get("specialty"),
            clinic_or_hospital=doc.get("clinic_or_hospital"),
            appointment_time=doc["appointment_time"],
            phone=doc.get("phone"),
            notes=doc.get("notes"),
            is_completed=doc["is_completed"],
            created_at=doc["created_at"],
        )

    @staticmethod
    def _to_out(d: dict) -> DoctorAppointmentOut:
        return DoctorAppointmentOut(
            id=str(d["_id"]),
            elder_id=d["elder_id"],
            doctor_name=d["doctor_name"],
            specialty=d.get("specialty"),
            clinic_or_hospital=d.get("clinic_or_hospital"),
            appointment_time=d["appointment_time"],
            phone=d.get("phone"),
            notes=d.get("notes"),
            is_completed=d.get("is_completed", False),
            created_at=d.get("created_at", datetime.now(timezone.utc)),
        )

    async def list_appointments(
        self,
        elder_id: str = "default_elder",
        upcoming_only: bool = False,
    ) -> list[DoctorAppointmentOut]:
        now = datetime.now(timezone.utc)
        if self.db is not None:
            try:
                query: dict = {"elder_id": elder_id}
                if upcoming_only:
                    query["appointment_time"] = {"$gte": now}
                docs = await self.db.doctor_appointments.find(query).sort("appointment_time", 1).to_list(length=30)
                merged = {str(doc['_id']): doc for doc in docs}
                docs = sorted(merged.values(), key=lambda doc: as_utc(doc['appointment_time']))[:30]
                return [self._to_out(d) for d in docs]
            except Exception as exc:
                raise StorageUnavailable() from exc

        docs = [
            d
            for d in _DEFAULT_APPOINTMENTS
            if d.get("elder_id") == elder_id and (not upcoming_only or as_utc(d["appointment_time"]) >= now)
        ]
        docs = sorted(docs, key=lambda doc: as_utc(doc["appointment_time"]))[:30]
        return [self._to_out(d) for d in docs]
