import asyncio
from types import SimpleNamespace
import pytest

from app.repositories.notes import NotesRepository, _MEMORY_NOTES
from app.repositories.chats import ChatsRepository, _MEMORY_SESSIONS, _MEMORY_MESSAGES
from app.repositories.storage_errors import StorageUnavailable


def test_failed_mongo_startup_keeps_mongo_and_recovers(monkeypatch):
    from fastapi import FastAPI
    from app import main
    from app.api.health import health_check
    settings = main.get_settings().model_copy(update={'mongodb_uri': 'mongodb://synthetic', 'mongodb_db_name': 'demo'})
    class Client:
        def __init__(self, *args, **kwargs):
            self.admin = self
            self.attempts = 0
        async def command(self, name):
            self.attempts += 1
            if self.attempts == 1: raise RuntimeError('offline')
        def __getitem__(self, name): return SimpleNamespace(client=self)
        def close(self): pass
    monkeypatch.setattr(main, 'get_settings', lambda: settings)
    monkeypatch.setattr(main, 'AsyncIOMotorClient', Client)
    async def exercise():
        app = FastAPI()
        async with main.lifespan(app):
            assert app.state.db is not None and not app.state.db_connected
            status = await health_check(SimpleNamespace(app=app))
            assert status['providers']['mongodb_connected'] is True
            assert status['storage_backend'] == 'mongodb'
    asyncio.run(exercise())


def test_failed_database_write_does_not_create_a_temporary_note():
    class Cursor:
        def sort(self, *args):
            return self

        def limit(self, *args):
            return self

        async def to_list(self, **kwargs):
            return []

    class Collection:
        async def insert_one(self, doc):
            raise RuntimeError("database temporarily unavailable")

        def find(self, *args):
            return Cursor()

    class Database:
        def __getitem__(self, name):
            return Collection()

    async def exercise():
        repo = NotesRepository(Database())
        with pytest.raises(StorageUnavailable):
            await repo.create_note("Fallback test", "Remember this", elder_id="fallback-test")
        assert not any(doc.get("elder_id") == "fallback-test" for doc in _MEMORY_NOTES)

    try:
        asyncio.run(exercise())
    finally:
        _MEMORY_NOTES[:] = [doc for doc in _MEMORY_NOTES if doc.get("elder_id") != "fallback-test"]


def test_failed_database_write_does_not_create_a_temporary_chat():
    class Cursor:
        def sort(self, *args): return self
        def limit(self, *args): return self
        async def to_list(self, **kwargs): return []
    class Collection:
        async def insert_one(self, doc): raise RuntimeError('offline')
        async def update_one(self, *args): raise RuntimeError('offline')
        async def find_one(self, *args): return None
        def find(self, *args): return Cursor()
    class Database:
        chat_sessions = Collection()
        chat_messages = Collection()
    async def exercise():
        repo = ChatsRepository(Database())
        with pytest.raises(StorageUnavailable):
            await repo.create_session(title='Temporary chat', chat_id='fallback-chat-test')
        assert not any(item['_id'] == 'fallback-chat-test' for item in _MEMORY_SESSIONS)
    try:
        asyncio.run(exercise())
    finally:
        _MEMORY_SESSIONS[:] = [item for item in _MEMORY_SESSIONS if item['_id'] != 'fallback-chat-test']
        _MEMORY_MESSAGES[:] = [item for item in _MEMORY_MESSAGES if item['chat_id'] != 'fallback-chat-test']


def test_failed_note_write_returns_safe_service_unavailable(monkeypatch):
    from fastapi.testclient import TestClient
    from app.main import app

    class Collection:
        async def insert_one(self, doc):
            raise RuntimeError("secret database details")

    class Database:
        def __getitem__(self, name):
            return Collection()

    monkeypatch.setattr(app.state, "db", Database(), raising=False)
    response = TestClient(app).post('/api/v1/notes', json={'title': 'Test', 'content': 'Test'})
    assert response.status_code == 503
    assert 'not confirmed' in response.json()['detail']
    assert 'secret database details' not in response.text
