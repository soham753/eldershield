"""Trusted contacts and consent-gated simulated alert preview endpoints."""

from fastapi import APIRouter, HTTPException, Request
from app.repositories.contacts import ContactsRepository
from app.schemas.contacts import (
    AlertPreviewRequest,
    AlertPreviewResponse,
    TrustedContactCreate,
    TrustedContactOut,
)

router = APIRouter(tags=["contacts"])


@router.get("/contacts", response_model=list[TrustedContactOut])
async def list_contacts(request: Request) -> list[TrustedContactOut]:
    db = getattr(request.app.state, "db", None)
    repo = ContactsRepository(db)
    return await repo.list_contacts()


@router.post("/contacts", response_model=TrustedContactOut, status_code=201)
async def create_contact(payload: TrustedContactCreate, request: Request) -> TrustedContactOut:
    db = getattr(request.app.state, "db", None)
    repo = ContactsRepository(db)
    return await repo.create_contact(payload)


@router.post("/alerts/preview", response_model=AlertPreviewResponse)
async def preview_alert(payload: AlertPreviewRequest, request: Request) -> AlertPreviewResponse:
    db = getattr(request.app.state, "db", None)
    repo = ContactsRepository(db)
    preview = await repo.create_alert_preview(payload)
    if not preview:
        raise HTTPException(
            status_code=400,
            detail="Trusted contact not found or consent has not been granted.",
        )
    return preview
