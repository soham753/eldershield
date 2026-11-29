import pytest
from fastapi.testclient import TestClient
from app.main import app
from app.llm_section.tools.safety_tools import save_elder_note, list_elder_notes

client = TestClient(app)


def test_notes_crud_api():
    # 1. Create a note
    create_res = client.post(
        "/api/v1/notes",
        json={
            "elder_id": "test_elder_123",
            "title": "Evening Walk",
            "content": "Walk 20 minutes in garden before dinner",
            "category": "reminder",
            "tags": ["fitness", "evening"],
        },
    )
    assert create_res.status_code == 201
    created_note = create_res.json()
    assert created_note["title"] == "Evening Walk"
    assert created_note["category"] == "reminder"
    assert "note_id" in created_note
    note_id = created_note["note_id"]

    # 2. List notes
    list_res = client.get("/api/v1/notes?elder_id=test_elder_123")
    assert list_res.status_code == 200
    notes_list = list_res.json()
    assert any(n["note_id"] == note_id for n in notes_list)

    # 3. Delete note
    del_res = client.delete(f"/api/v1/notes/{note_id}")
    assert del_res.status_code == 200
    assert del_res.json()["deleted_note_id"] == note_id

    # 4. Verify deleted
    list_res_after = client.get("/api/v1/notes?elder_id=test_elder_123")
    notes_after = list_res_after.json()
    assert not any(n["note_id"] == note_id for n in notes_after)


def test_save_elder_note_tool():
    tool_output = save_elder_note.invoke(
        {
            "title": "Dr. Patel prescription",
            "content": "Take tablet twice a day",
            "category": "medicine",
            "elder_id": "test_elder_tool",
        }
    )
    assert tool_output["status"] == "success"
    assert "Dr. Patel prescription" in tool_output["message"]

    list_output = list_elder_notes.invoke({"elder_id": "test_elder_tool"})
    assert list_output["status"] == "success"
    assert any("Dr. Patel prescription" in n["title"] for n in list_output["notes"])
