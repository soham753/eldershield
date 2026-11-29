"""REST endpoints for senior wellness check-ins and status tracking."""

from fastapi import APIRouter, HTTPException, Query, Request
from app.core.timezones import get_timezone
from app.repositories.checkins import CheckInsRepository
from app.schemas.checkin import CheckInStatusResponse, WellnessCheckInCreate, WellnessCheckInOut

router = APIRouter(prefix="/checkin", tags=["checkin"])


@router.get("/status", response_model=CheckInStatusResponse)
async def get_checkin_status(
    request: Request,
    elder_id: str = Query(default="default_elder"),
    timezone_name: str = Query(default="UTC", alias="timezone", max_length=100),
) -> CheckInStatusResponse:
    db = getattr(request.app.state, "db", None)
    repo = CheckInsRepository(db)
    try:
        get_timezone(timezone_name)
    except ValueError:
        raise HTTPException(status_code=422, detail="Unknown timezone") from None
    return await repo.get_status(elder_id=elder_id, timezone_name=timezone_name)


@router.post("", response_model=WellnessCheckInOut, status_code=201)
async def log_wellness_checkin(
    payload: WellnessCheckInCreate,
    request: Request,
) -> WellnessCheckInOut:
    db = getattr(request.app.state, "db", None)
    repo = CheckInsRepository(db)
    return await repo.log_checkin(payload)
