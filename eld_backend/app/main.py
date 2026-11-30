"""FastAPI application entrypoint with MongoDB-backed storage."""

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from motor.motor_asyncio import AsyncIOMotorClient

from app.api import analysis, chat, checkin, contacts, health, history, notes, routine, voice
from app.core.config import get_settings
from app.core.logging import logger
from app.repositories.indexes import ensure_indexes
from app.repositories.storage_errors import StorageUnavailable


@asynccontextmanager
async def lifespan(app: FastAPI):
    settings = get_settings()
    app.state.db_connected = False
    uri = settings.effective_mongodb_uri
    client = AsyncIOMotorClient(uri, serverSelectionTimeoutMS=4000)
    db = client[settings.mongodb_db_name]
    app.state.db = db
    try:
        await client.admin.command("ping")
        app.state.db_connected = True
        await ensure_indexes(db)
        logger.info("Connected to MongoDB database '%s'.", settings.mongodb_db_name)
    except Exception as exc:
        logger.warning("MongoDB unavailable (%s); storage requests will fail until it reconnects.", type(exc).__name__)

    logger.info(
        "ElderShield API started (demo_mode=%s).",
        not settings.is_ai_configured,
    )
    yield

    client.close()


settings = get_settings()
app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Voice-first multilingual AI guardian & elder care companion for senior citizens in India.",
    lifespan=lifespan,
)


@app.exception_handler(StorageUnavailable)
async def storage_unavailable_handler(request, exc):
    return JSONResponse(status_code=503, content={"detail": "Storage is unavailable. Your change was not confirmed; please try again."})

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
