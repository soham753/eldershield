"""REST endpoints for senior wellness check-ins and status tracking."""

from fastapi import APIRouter, Query, Request
from app.repositories.checkins import CheckInsRepository
from app.schemas.checkin import CheckInStatusResponse, WellnessCheckInCreate, WellnessCheckInOut

router = APIRouter(prefix="/checkin", tags=["checkin"])


@router.get("/status", response_model=CheckInStatusResponse)
async def get_checkin_status(
    request: Request,
    elder_id: str = Query(default="default_elder"),
) -> CheckInStatusResponse:
    db = getattr(request.app.state, "db", None)
    repo = CheckInsRepository(db)
    return await repo.get_status(elder_id=elder_id)


@router.post("", response_model=WellnessCheckInOut, status_code=201)
async def log_wellness_checkin(
    payload: WellnessCheckInCreate,
    request: Request,
) -> WellnessCheckInOut:
    db = getattr(request.app.state, "db", None)
    repo = CheckInsRepository(db)
    return await repo.log_checkin(payload)
