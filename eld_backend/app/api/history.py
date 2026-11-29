"""Interaction history endpoints (metadata + analysis only, never raw audio)."""

from fastapi import APIRouter, HTTPException, Query, Request
from app.repositories.scam_checks import ScamChecksRepository
from app.schemas.analysis import HistoryItemSummary, HistoryListResponse

router = APIRouter(tags=["history"])


@router.get("/history", response_model=HistoryListResponse)
async def list_history(
    request: Request,
    limit: int = Query(default=20, ge=1, le=100),
    risk_level: str | None = Query(default=None),
) -> HistoryListResponse:
    db = getattr(request.app.state, "db", None)
    repo = ScamChecksRepository(db)
    items, total = await repo.list_checks(limit=limit, risk_level=risk_level)
    return HistoryListResponse(items=items, total=total)


@router.get("/history/{check_id}", response_model=HistoryItemSummary)
async def get_history_item(check_id: str, request: Request) -> HistoryItemSummary:
    db = getattr(request.app.state, "db", None)
    repo = ScamChecksRepository(db)
    item = await repo.get_check(check_id)
    if not item:
        raise HTTPException(status_code=404, detail="History record not found.")
    return item
