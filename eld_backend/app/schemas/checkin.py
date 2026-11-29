"""Pydantic schemas for daily senior wellness check-ins and missed check-in alerts."""

from datetime import datetime
from pydantic import BaseModel, Field


class WellnessCheckInCreate(BaseModel):
    elder_id: str = Field(default="default_elder", max_length=100)
    mood: str = Field(default="calm", max_length=60)
    reported_physical: str = Field(default="good", max_length=120)
    alert_family_if_missed: bool = True
    notes: str | None = Field(default=None, max_length=400)


class WellnessCheckInOut(BaseModel):
    id: str
    elder_id: str
    checkin_time: datetime
    mood: str
    reported_physical: str
    alert_family_if_missed: bool = True
    notes: str | None = None


class CheckInStatusResponse(BaseModel):
    checked_in_today: bool
    last_checkin_time: datetime | None = None
    streak_days: int = 1
    status_message: str
