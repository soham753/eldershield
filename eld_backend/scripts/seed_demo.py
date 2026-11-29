"""Optional synthetic demo seeder."""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from app.core.config import get_settings


async def main() -> None:
    settings = get_settings()
    client = AsyncIOMotorClient(settings.mongodb_uri, serverSelectionTimeoutMS=3000)
    db = client[settings.mongodb_db_name]
    existing = await db.trusted_contacts.count_documents({})
    if existing == 0:
        await db.trusted_contacts.insert_one(
            {
                "display_name": "Ramesh Patel (Son)",
                "relationship": "Son",
                "contact_value": "+919825012345",
                "consent_status": "granted",
            }
        )
    client.close()


if __name__ == "__main__":
    asyncio.run(main())
