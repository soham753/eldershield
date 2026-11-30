"""Pydantic schemas for elder notes and reminders."""

from datetime import datetime
from typing import Literal
from pydantic import BaseModel, Field


class ElderNoteCreate(BaseModel):
    elder_id: str = Field(default="default_elder", max_length=100)
    title: str = Field(..., min_length=1, max_length=150)
    content: str = Field(..., min_length=1, max_length=2000)
    category: Literal["medicine", "doctor", "reminder", "family", "general"] = "general"
    tags: list[str] = Field(default_factory=list)
    reminder_at: datetime | None = None
    is_task: bool = False


class ElderNoteOut(BaseModel):
    note_id: str
    elder_id: str = "default_elder"
    title: str
    content: str
    category: str = "general"
    tags: list[str] = Field(default_factory=list)
    source: str = "voice_assistant"
    created_at: datetime
    reminder_at: datetime | None = None
    is_task: bool = False
    completed: bool = False
    is_temporary: bool = False


class ElderNoteUpdate(BaseModel):
    reminder_at: datetime | None = None
    completed: bool | None = None
