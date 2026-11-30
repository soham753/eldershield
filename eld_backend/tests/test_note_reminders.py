import asyncio
import json

from fastapi.testclient import TestClient
from langchain_core.messages import AIMessage

from app.llm_section.graph.graph import _run_tools_node
from app.main import app


def test_task_and_reminder_api_flow(tmp_path, monkeypatch):
    from app.repositories.local_database import LocalDatabase
    monkeypatch.setattr(app.state, 'db', LocalDatabase(tmp_path / 'test.sqlite3'), raising=False)
    client = TestClient(app)
    created = client.post('/api/v1/notes', json={'title': 'Call clinic', 'content': 'Ask about visit', 'is_task': True, 'reminder_at': '2030-06-01T09:00:00+05:30'})
    assert created.status_code == 201
    note_id = created.json()['note_id']
    updated = client.patch(f'/api/v1/notes/{note_id}', json={'completed': True, 'reminder_at': None})
    assert updated.status_code == 200
    assert updated.json()['completed'] is True
    assert updated.json()['reminder_at'] is None
    assert any(n['note_id'] == note_id and n['is_task'] for n in client.get('/api/v1/notes').json())
    assert client.delete(f'/api/v1/notes/{note_id}').status_code == 200


def test_assistant_tool_saves_to_notes_api(tmp_path, monkeypatch):
    from app.repositories.local_database import LocalDatabase
    db = LocalDatabase(tmp_path / 'test.sqlite3')
    monkeypatch.setattr(app.state, 'db', db, raising=False)
    message = AIMessage(content='', tool_calls=[{'name': 'schedule_task', 'args': {'title': 'AI task', 'due_at': '2030-06-01T09:00:00+05:30'}, 'id': 'call-1', 'type': 'tool_call'}])
    result = asyncio.run(_run_tools_node({'messages': [message], 'db': db}))
    payload = json.loads(result['messages'][0].content)
    assert payload['status'] == 'success'
    notes = TestClient(app).get('/api/v1/notes').json()
    assert any(n['note_id'] == payload['note_id'] and n['is_task'] and n['reminder_at'] for n in notes)


def test_assistant_rejects_time_without_timezone(tmp_path):
    from app.repositories.local_database import LocalDatabase
    message = AIMessage(content='', tool_calls=[{'name': 'schedule_task', 'args': {'title': 'Task', 'due_at': '2030-06-01T09:00:00'}, 'id': 'call-2', 'type': 'tool_call'}])
    result = asyncio.run(_run_tools_node({'messages': [message], 'db': LocalDatabase(tmp_path / 'test.sqlite3')}))
    assert 'timezone offset' in result['messages'][0].content
