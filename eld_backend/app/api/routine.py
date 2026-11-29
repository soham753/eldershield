"""REST endpoints for senior daily medicine routines and doctor appointments."""

from fastapi import APIRouter, Query, Request
from app.repositories.appointments import AppointmentsRepository
from app.repositories.medicines import MedicinesRepository
from app.schemas.routine import (
    DailyRoutineResponse,
    DoctorAppointmentCreate,
    DoctorAppointmentOut,
    MedicineIntakeCreate,
    MedicineIntakeRecord,
)

router = APIRouter(prefix="/routine", tags=["routine"])


@router.get("", response_model=DailyRoutineResponse)
async def get_daily_routine(
    request: Request,
    elder_id: str = Query(default="default_elder"),
    date: str | None = Query(default=None),
) -> DailyRoutineResponse:
    db = getattr(request.app.state, "db", None)
    repo = MedicinesRepository(db)
    return await repo.get_daily_routine(elder_id=elder_id, date_str=date)


@router.post("/medicine", response_model=MedicineIntakeRecord, status_code=201)
async def log_medicine_intake(
    payload: MedicineIntakeCreate,
    request: Request,
) -> MedicineIntakeRecord:
    db = getattr(request.app.state, "db", None)
    repo = MedicinesRepository(db)
    return await repo.log_intake(payload)


@router.get("/appointments", response_model=list[DoctorAppointmentOut])
async def list_doctor_appointments(
    request: Request,
    elder_id: str = Query(default="default_elder"),
) -> list[DoctorAppointmentOut]:
    db = getattr(request.app.state, "db", None)
    repo = AppointmentsRepository(db)
    return await repo.list_appointments(elder_id=elder_id)


@router.post("/appointments", response_model=DoctorAppointmentOut, status_code=201)
async def create_doctor_appointment(
    payload: DoctorAppointmentCreate,
    request: Request,
) -> DoctorAppointmentOut:
    db = getattr(request.app.state, "db", None)
    repo = AppointmentsRepository(db)
    return await repo.create_appointment(payload)
