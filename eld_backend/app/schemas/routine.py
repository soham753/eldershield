"""Pydantic schemas for senior medicine routine, intake logs, and doctor appointments."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

MedicineSlot = Literal["morning", "afternoon", "evening", "night"]


class MedicineScheduleItem(BaseModel):
    id: str
    name: str = Field(..., max_length=120)
    dosage: str = Field(default="1 tablet", max_length=60)
    slot: MedicineSlot
    instructions: str = Field(default="Take after food with water", max_length=200)
    is_active: bool = True


class MedicineScheduleCreate(BaseModel):
    elder_id: str = Field(default="default_elder", max_length=100)
    name: str = Field(..., min_length=1, max_length=120)
    slot: MedicineSlot


class MedicineIntakeCreate(BaseModel):
    elder_id: str = Field(default="default_elder", max_length=100)
    medicine_name: str = Field(..., max_length=120)
    slot: MedicineSlot
    taken_at: datetime | None = None
    notes: str | None = Field(default=None, max_length=300)


class MedicineIntakeRecord(BaseModel):
    id: str
    elder_id: str
    medicine_name: str
    slot: MedicineSlot
    taken_at: datetime
    notes: str | None = None


class DailySlotStatus(BaseModel):
    slot: MedicineSlot
    label: str
    medicines: list[str]
    taken_medicines: list[str] = Field(default_factory=list)
    is_taken: bool
    taken_at: datetime | None = None


class DailyRoutineResponse(BaseModel):
    date: str
    elder_id: str
    slots: list[DailySlotStatus]
    total_slots: int
    completed_slots: int
    adherence_percentage: int


class DoctorAppointmentCreate(BaseModel):
    elder_id: str = Field(default="default_elder", max_length=100)
    doctor_name: str = Field(..., max_length=120)
    specialty: str | None = Field(default=None, max_length=120)
    clinic_or_hospital: str | None = Field(default=None, max_length=200)
    appointment_time: datetime
    phone: str | None = Field(default=None, max_length=40)
    notes: str | None = Field(default=None, max_length=400)


class DoctorAppointmentOut(BaseModel):
    id: str
    elder_id: str
    doctor_name: str
    specialty: str | None = None
    clinic_or_hospital: str | None = None
    appointment_time: datetime
    phone: str | None = None
    notes: str | None = None
    is_completed: bool = False
    created_at: datetime
