"""Repository for trusted_contacts and consent-gated alert_previews."""

from datetime import datetime, timezone
from uuid import uuid4
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase
from app.repositories.storage_errors import StorageUnavailable
from app.schemas.contacts import (
    AlertPreviewRequest,
    AlertPreviewResponse,
    TrustedContactCreate,
    TrustedContactOut,
)
from app.core.timezones import as_utc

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
                merged = {str(doc['_id']): doc for doc in docs}
                return [_to_contact_out(d) for d in sorted(merged.values(), key=lambda doc: as_utc(doc['created_at']), reverse=True)[:50]]
            except Exception as exc:
                raise StorageUnavailable() from exc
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
            except Exception as exc:
                raise StorageUnavailable() from exc

        doc["_id"] = uuid4().hex[:24]
        _MEMORY_CONTACTS.insert(0, doc)
        return _to_contact_out(doc)

    async def get_contact(self, contact_id: str) -> dict | None:
        if self.db is not None and ObjectId.is_valid(contact_id):
            try:
                doc = await self.db.trusted_contacts.find_one({"_id": ObjectId(contact_id)})
                if doc:
                    return doc
                return None
            except Exception as exc:
                raise StorageUnavailable() from exc
        if self.db is not None:
            return None
        for d in _MEMORY_CONTACTS:
            if str(d["_id"]) == contact_id:
                return d
        return None

    async def create_alert_preview(self, payload: AlertPreviewRequest) -> AlertPreviewResponse | None:
        contact = await self.get_contact(payload.trusted_contact_id)
        if not contact or contact.get("consent_status") != "granted":
            return None

        name = contact["display_name"]
        lang = (payload.language or "en").lower()
        msg_templates = {
            "gu": (
                f"ElderShield સુરક્ષા એલર્ટ ({name}): {payload.risk_level} જોખમ "
                f"({payload.category}) સંભવિત છે. કૃપા કરીને કૉલ કરીને ખબર પૂછો. "
                f"[સિમ્યુલેટેડ પ્રીવ્યૂ – કોઈ બાહ્ય સંદેશ મોકલ્યો નથી]"
            ),
            "hi": (
                f"ElderShield सुरक्षा अलर्ट ({name}): {payload.risk_level} जोखिम "
                f"({payload.category}) पाया गया है। कृपया कॉल करके बात करें। "
                f"[सिमुलेटेड प्रीव्यू – कोई बाहरी संदेश नहीं भेजा गया]"
            ),
            "mr": (
                f"ElderShield सुरक्षा इशारा ({name}): {payload.risk_level} धोका "
                f"({payload.category}) आढळला आहे. कृपया कॉल करून खात्री करा. "
                f"[सिम्युलेटेड प्रीव्ह्यू – कोणताही बाह्य संदेश पाठवला नाही]"
            ),
            "ta": (
                f"ElderShield பாதுகாப்பு எச்சரிக்கை ({name}): {payload.risk_level} ஆபத்து "
                f"({payload.category}) கண்டறியப்பட்டது. உடனே அழைத்துப் பேசவும். "
                f"[மாதிரி முன்னோட்டம் – வெளிப்புறச் செய்தி அனுப்பப்படவில்லை]"
            ),
            "bn": (
                f"ElderShield নিরাপত্তা সতর্কতা ({name}): {payload.risk_level} ঝুঁকি "
                f"({payload.category}) শনাক্ত হয়েছে। অনুগ্রহ করে কল করে খোঁজ নিন। "
                f"[নমুনা প্রিভিউ – কোনো বাহ্যিক বার্তা পাঠানো হয়নি]"
            ),
        }
        msg = msg_templates.get(
            lang,
            (
                f"ElderShield Safety Alert for {name}: A {payload.risk_level} risk "
                f"({payload.category}) situation was just flagged. Please call and check in. "
                f"[Simulated Preview – No external message sent]"
            ),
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
            except Exception as exc:
                raise StorageUnavailable() from exc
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
