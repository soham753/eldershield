"""Idempotent MongoDB index creation."""

from motor.motor_asyncio import AsyncIOMotorDatabase
from app.core.logging import logger


async def ensure_indexes(db: AsyncIOMotorDatabase) -> None:
    try:
        await db.trusted_contacts.create_index([("consent_status", 1), ("created_at", -1)])
        await db.scam_checks.create_index([("created_at", -1)])
        await db.scam_checks.create_index([("session_id", 1), ("created_at", -1)], sparse=True)
        await db.scam_checks.create_index([("risk_level", 1), ("created_at", -1)])
        await db.alert_previews.create_index([("created_at", -1)])
        await db.alert_previews.create_index([("scam_check_id", 1)])
        await db.chat_sessions.create_index([("updated_at", -1)])
        await db.chat_messages.create_index([("chat_id", 1), ("created_at", 1)])
        logger.info("MongoDB indexes verified.")
    except Exception as exc:
        logger.warning("Failed to create MongoDB indexes: %s", type(exc).__name__)
