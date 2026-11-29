"""Repository for trusted_contacts and consent-gated alert_previews."""

from datetime import datetime, timezone
from uuid import uuid4
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.schemas.contacts import (
    AlertPreviewRequest,
    AlertPreviewResponse,
    TrustedContactCreate,
    TrustedContactOut,
)

_MEMORY_CONTACTS: list[dict] = []
_MEMORY_PREVIEWS: list[dict] = []


def mask_contact(value: str) -> str:
    cleaned = value.strip()
    if len(cleaned) <= 4:
        return "****"
    return f"{cleaned[:3]}****{cleaned[-4:]}"


def _to_contact_out(doc: dict) -> TrustedContactOut:
    return TrustedContactOut(
        id=str(doc["_id"]),
        display_name=doc["display_name"],
        relationship=doc.get("relationship"),
        masked_contact=mask_contact(doc["contact_value"]),
        contact_value=doc["contact_value"],
        consent_status=doc.get("consent_status", "pending"),
        created_at=doc.get("created_at", datetime.now(timezone.utc)),
    )


class ContactsRepository:
    def __init__(self, db: AsyncIOMotorDatabase | None):
        self.db = db

    async def list_contacts(self) -> list[TrustedContactOut]:
        if self.db is not None:
            try:
                docs = await self.db.trusted_contacts.find().sort("created_at", -1).to_list(length=50)
                if docs:
                    return [_to_contact_out(d) for d in docs]
            except Exception:
                pass
        return [_to_contact_out(d) for d in _MEMORY_CONTACTS]

    async def create_contact(self, payload: TrustedContactCreate) -> TrustedContactOut:
        doc = {
            "display_name": payload.display_name.strip(),
            "relationship": (payload.relationship or "family").strip(),
            "contact_value": payload.contact_value.strip(),
            "consent_status": payload.consent_status,
            "created_at": datetime.now(timezone.utc),
        }
        if self.db is not None:
            try:
                res = await self.db.trusted_contacts.insert_one(doc)
                doc["_id"] = res.inserted_id
                return _to_contact_out(doc)
            except Exception:
                pass

        doc["_id"] = uuid4().hex[:24]
        _MEMORY_CONTACTS.insert(0, doc)
        return _to_contact_out(doc)

    async def get_contact(self, contact_id: str) -> dict | None:
        if self.db is not None and ObjectId.is_valid(contact_id):
            try:
                doc = await self.db.trusted_contacts.find_one({"_id": ObjectId(contact_id)})
                if doc:
                    return doc
            except Exception:
                pass
        for d in _MEMORY_CONTACTS:
            if str(d["_id"]) == contact_id:
                return d
        return None

    async def create_alert_preview(self, payload: AlertPreviewRequest) -> AlertPreviewResponse | None:
        contact = await self.get_contact(payload.trusted_contact_id)
        if not contact or contact.get("consent_status") != "granted":
            return None

        name = contact["display_name"]
        msg = (
            f"ElderShield Safety Alert for {name}: A {payload.risk_level} risk "
            f"({payload.category}) situation was just flagged. Please call and check in. "
            f"[Simulated Preview – No external message sent]"
        )
        now = datetime.now(timezone.utc)
        doc = {
            "scam_check_id": payload.scam_check_id,
            "trusted_contact_id": str(contact["_id"]),
            "message_preview": msg,
            "requires_confirmation": True,
            "delivery_status": "preview_only",
            "created_at": now,
        }
        preview_id = uuid4().hex[:24]
        if self.db is not None:
            try:
                res = await self.db.alert_previews.insert_one(doc)
                preview_id = str(res.inserted_id)
            except Exception:
                _MEMORY_PREVIEWS.insert(0, doc)
        else:
            _MEMORY_PREVIEWS.insert(0, doc)

        return AlertPreviewResponse(
            preview_id=preview_id,
            trusted_contact_id=str(contact["_id"]),
            contact_name=name,
            message_preview=msg,
            requires_confirmation=True,
            delivery_status="preview_only",
            created_at=now,
        )
