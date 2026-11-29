"""FastAPI application entrypoint with graceful MongoDB lifespan and demo fallback."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient

from app.api import analysis, chat, checkin, contacts, health, history, notes, routine, voice
from app.core.config import get_settings
from app.core.logging import logger
from app.repositories.indexes import ensure_indexes


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    app.state.db = None
    app.state.db_connected = False
    client: AsyncIOMotorClient | None = None

    if settings.mongodb_uri and settings.mongodb_uri.strip():
        try:
            client = AsyncIOMotorClient(
                settings.mongodb_uri.strip(),
                serverSelectionTimeoutMS=4000,
            )
            await client.admin.command("ping")
            db = client[settings.mongodb_db_name]
            app.state.db = db
            app.state.db_connected = True
            await ensure_indexes(db)
            logger.info("Connected to MongoDB Atlas database '%s'.", settings.mongodb_db_name)
        except Exception as exc:
            logger.warning(
                "MongoDB Atlas unavailable (%s); continuing in resilient in-memory demo mode.",
                type(exc).__name__,
            )
    else:
        logger.info("MONGODB_URI not set; running in resilient in-memory demo mode.")

    logger.info(
        "ElderShield API started (demo_mode=%s).",
        not settings.is_groq_configured,
    )
    yield

    if client is not None:
        client.close()


settings = get_settings()
app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Voice-first multilingual AI guardian & elder care companion for senior citizens in India.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Chat-Id", "X-Speech-Provider"],
)

app.include_router(health.router, prefix=settings.api_v1_prefix)
app.include_router(voice.router, prefix=settings.api_v1_prefix)
app.include_router(analysis.router, prefix=settings.api_v1_prefix)
app.include_router(chat.router, prefix=settings.api_v1_prefix)
app.include_router(history.router, prefix=settings.api_v1_prefix)
app.include_router(contacts.router, prefix=settings.api_v1_prefix)
app.include_router(routine.router, prefix=settings.api_v1_prefix)
app.include_router(checkin.router, prefix=settings.api_v1_prefix)
app.include_router(notes.router, prefix=settings.api_v1_prefix)


if __name__ == "__main__":
    from pathlib import Path
    import uvicorn

    uvicorn.run(
        "app.main:app",
        host="127.0.0.1",
        port=8000,
        reload=True,
        reload_dirs=[str(Path(__file__).resolve().parent)],
    )
