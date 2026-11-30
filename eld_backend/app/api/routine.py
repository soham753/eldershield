"""REST endpoints for senior daily medicine routines and doctor appointments."""

from datetime import date as Date
from fastapi import APIRouter, HTTPException, Query, Request
from app.core.timezones import get_timezone
from app.repositories.appointments import AppointmentsRepository
from app.repositories.medicines import MedicinesRepository
from app.schemas.routine import (
    DailyRoutineResponse,
    DoctorAppointmentCreate,
    DoctorAppointmentOut,
    MedicineIntakeCreate,
    MedicineIntakeRecord,
    MedicineScheduleCreate,
)

router = APIRouter(prefix="/routine", tags=["routine"])


@router.post('/medicines', status_code=201)
async def add_scheduled_medicine(payload: MedicineScheduleCreate, request: Request) -> dict:
    try:
        return await MedicinesRepository(getattr(request.app.state, 'db', None)).add_schedule(payload)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    except Exception:
        raise HTTPException(status_code=503, detail='Could not save the medicine schedule.') from None


@router.get("", response_model=DailyRoutineResponse)
async def get_daily_routine(
    request: Request,
    elder_id: str = Query(default="default_elder"),
    date: Date | None = Query(default=None),
    timezone_name: str = Query(default="UTC", alias="timezone", max_length=100),
) -> DailyRoutineResponse:
    db = getattr(request.app.state, "db", None)
    repo = MedicinesRepository(db)
    try:
        get_timezone(timezone_name)
    except ValueError:
        raise HTTPException(status_code=422, detail="Unknown timezone") from None
    return await repo.get_daily_routine(elder_id=elder_id, date_str=date.isoformat() if date else None, timezone_name=timezone_name)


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
    upcoming_only: bool = Query(default=False),
) -> list[DoctorAppointmentOut]:
    db = getattr(request.app.state, "db", None)
    repo = AppointmentsRepository(db)
    return await repo.list_appointments(elder_id=elder_id, upcoming_only=upcoming_only)


@router.post("/appointments", response_model=DoctorAppointmentOut, status_code=201)
async def create_doctor_appointment(
    payload: DoctorAppointmentCreate,
    request: Request,
) -> DoctorAppointmentOut:
    db = getattr(request.app.state, "db", None)
    repo = AppointmentsRepository(db)
    return await repo.create_appointment(payload)
