"""Pydantic schemas for trusted contacts and consent-gated alert previews."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field

ConsentStatus = Literal["pending", "granted", "revoked"]


class TrustedContactCreate(BaseModel):
    display_name: str = Field(..., min_length=1, max_length=80)
    relationship: str | None = Field(default="family", max_length=40)
    contact_value: str = Field(..., min_length=5, max_length=40)
    consent_status: ConsentStatus = "granted"


class TrustedContactOut(BaseModel):
    id: str
    display_name: str
    relationship: str | None = None
    masked_contact: str
    contact_value: str
    consent_status: ConsentStatus
    created_at: datetime


class AlertPreviewRequest(BaseModel):
    scam_check_id: str | None = None
    trusted_contact_id: str
    risk_level: str = "HIGH"
    category: str = "Suspected Scam"
    language: str = "en"


class AlertPreviewResponse(BaseModel):
    preview_id: str
    trusted_contact_id: str
    contact_name: str
    message_preview: str
    requires_confirmation: bool = True
    delivery_status: Literal["preview_only"] = "preview_only"
    created_at: datetime
