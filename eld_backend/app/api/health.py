"""Health and readiness endpoints (zero-secret safe)."""

from fastapi import APIRouter, Request
from app.core.config import get_settings

router = APIRouter(tags=["health"])


@router.get("/health")
async def health_check(request: Request) -> dict:
    settings = get_settings()
    db_connected = getattr(request.app.state, "db_connected", False)
    db = getattr(request.app.state, "db", None)
    if db is not None:
        try:
            await db.client.admin.command("ping")
            db_connected = True
        except Exception:
            db_connected = False
        request.app.state.db_connected = db_connected
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "demo_mode": not settings.is_ai_configured,
        "storage_backend": "mongodb",
        "mongodb_configured": True,
        "providers": {
            "groq_configured": settings.is_groq_configured,
            "gemini_configured": settings.is_gemini_configured,
            "deepgram_configured": settings.is_deepgram_configured,
            "mongodb_connected": db_connected,
        },
    }
