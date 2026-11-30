"""API endpoints for managing elder notes and voice-recorded reminders."""

from fastapi import APIRouter, HTTPException, Request
from app.repositories.notes import NotesRepository
from app.schemas.notes import ElderNoteCreate, ElderNoteOut, ElderNoteUpdate

router = APIRouter(prefix="/notes", tags=["notes"])


@router.post("", response_model=ElderNoteOut, status_code=201)
async def create_note(payload: ElderNoteCreate, request: Request) -> ElderNoteOut:
    db = getattr(request.app.state, "db", None)
    repo = NotesRepository(db)
    return await repo.create_note(
        elder_id=payload.elder_id,
        title=payload.title,
        content=payload.content,
        category=payload.category,
        tags=payload.tags,
        source="manual",
        reminder_at=payload.reminder_at,
        is_task=payload.is_task,
    )


@router.get("", response_model=list[ElderNoteOut])
async def list_notes(
    request: Request,
    limit: int = 50,
    elder_id: str = "default_elder",
) -> list[ElderNoteOut]:
    db = getattr(request.app.state, "db", None)
    repo = NotesRepository(db)
    return await repo.list_notes(elder_id=elder_id, limit=limit)


@router.get("/due", response_model=list[ElderNoteOut])
async def list_due_notes(
    request: Request,
    elder_id: str = "default_elder",
) -> list[ElderNoteOut]:
    repo = NotesRepository(getattr(request.app.state, "db", None))
    return await repo.list_due_notes(elder_id=elder_id)


@router.patch("/{note_id}", response_model=ElderNoteOut)
async def update_note(
    note_id: str,
    payload: ElderNoteUpdate,
    request: Request,
    elder_id: str | None = None,
) -> ElderNoteOut:
    repo = NotesRepository(getattr(request.app.state, "db", None))
    result = await repo.update_note(note_id, payload.model_dump(exclude_unset=True), elder_id=elder_id)
    if not result:
        raise HTTPException(status_code=404, detail="Note not found")
    return result


@router.delete("/{note_id}", status_code=200)
async def delete_note(
    note_id: str,
    request: Request,
    elder_id: str | None = None,
) -> dict:
    db = getattr(request.app.state, "db", None)
    repo = NotesRepository(db)
    ok = await repo.delete_note(note_id, elder_id=elder_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Note not found")
    return {"status": "success", "deleted_note_id": note_id}
