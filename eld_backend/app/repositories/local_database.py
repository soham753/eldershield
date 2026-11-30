"""Small persistent SQLite document store for the single-user prototype.

The interface covers only repository operations used by ElderShield. Records are
stored locally; this does not provide authentication or synchronization.
"""
import asyncio
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from bson import ObjectId, json_util


def _comparable(value):
    if isinstance(value, datetime):
        return (value if value.tzinfo else value.replace(tzinfo=timezone.utc)).timestamp()
    return value


def _matches(doc, query):
    for key, expected in (query or {}).items():
        actual = doc.get(key)
        if isinstance(expected, dict):
            for operator, operand in expected.items():
                if operator == '$ne':
                    if actual == operand: return False
                elif actual is None:
                    return False
                elif operator == '$gte' and not _comparable(actual) >= _comparable(operand): return False
                elif operator == '$lt' and not _comparable(actual) < _comparable(operand): return False
                elif operator == '$lte' and not _comparable(actual) <= _comparable(operand): return False
                elif operator not in ('$gte', '$lt', '$lte'): raise ValueError('Unsupported query operator')
        elif actual != expected:
            return False
    return True


class LocalCursor:
    def __init__(self, collection, query):
        self.collection, self.query = collection, query
        self.order, self.count = None, None

    def sort(self, key, direction):
        self.order = (key, direction)
        return self

    def limit(self, count):
        self.count = max(0, count)
        return self

    async def to_list(self, length=None):
        docs = [doc for doc in await self.collection._read_all() if _matches(doc, self.query)]
        if self.order:
            key, direction = self.order
            docs.sort(key=lambda doc: (doc.get(key) is not None, _comparable(doc.get(key))), reverse=direction < 0)
        cap = self.count if length is None else length if self.count is None else min(length, self.count)
        return docs[:cap] if cap is not None else docs


class LocalCollection:
    def __init__(self, database, name):
        self.database, self.name = database, name

    def find(self, query=None):
        return LocalCursor(self, query)

    async def _read_all(self):
        def read():
            with sqlite3.connect(self.database.path) as conn:
                rows = conn.execute('SELECT document FROM records WHERE collection = ?', (self.name,)).fetchall()
            return [json_util.loads(row[0]) for row in rows]
        return await asyncio.to_thread(read)

    async def insert_one(self, doc):
        doc.setdefault('_id', ObjectId())
        payload = json_util.dumps(doc)
        def insert():
            with sqlite3.connect(self.database.path) as conn:
                conn.execute('INSERT INTO records (collection, doc_id, document) VALUES (?, ?, ?)', (self.name, str(doc['_id']), payload))
        await asyncio.to_thread(insert)
        return SimpleNamespace(inserted_id=doc['_id'])

    async def find_one(self, query):
        docs = await self.find(query).to_list(length=1)
        return docs[0] if docs else None

    async def count_documents(self, query):
        return len(await self.find(query).to_list(length=None))

    async def update_one(self, query, update):
        if set(update) != {'$set'}: raise ValueError('Unsupported update')
        def update_record():
            with sqlite3.connect(self.database.path) as conn:
                conn.execute('BEGIN IMMEDIATE')
                rows = conn.execute('SELECT doc_id, document FROM records WHERE collection = ?', (self.name,)).fetchall()
                for doc_id, raw in rows:
                    doc = json_util.loads(raw)
                    if _matches(doc, query):
                        doc.update(update['$set'])
                        conn.execute('UPDATE records SET document = ? WHERE collection = ? AND doc_id = ?', (json_util.dumps(doc), self.name, doc_id))
                        return SimpleNamespace(matched_count=1)
            return SimpleNamespace(matched_count=0)
        return await asyncio.to_thread(update_record)

    async def _delete(self, query, one):
        def delete_records():
            with sqlite3.connect(self.database.path) as conn:
                conn.execute('BEGIN IMMEDIATE')
                rows = conn.execute('SELECT doc_id, document FROM records WHERE collection = ?', (self.name,)).fetchall()
                ids = [doc_id for doc_id, raw in rows if _matches(json_util.loads(raw), query)]
                if one: ids = ids[:1]
                conn.executemany('DELETE FROM records WHERE collection = ? AND doc_id = ?', [(self.name, doc_id) for doc_id in ids])
                return SimpleNamespace(deleted_count=len(ids))
        return await asyncio.to_thread(delete_records)

    async def delete_one(self, query): return await self._delete(query, True)
    async def delete_many(self, query): return await self._delete(query, False)
    async def create_index(self, *args, **kwargs): return None


class LocalDatabase:
    def __init__(self, path):
        self.path = str(Path(path).resolve())
        Path(self.path).parent.mkdir(parents=True, exist_ok=True)
        with sqlite3.connect(self.path) as conn:
            conn.execute('CREATE TABLE IF NOT EXISTS records (collection TEXT NOT NULL, doc_id TEXT NOT NULL, document TEXT NOT NULL, PRIMARY KEY (collection, doc_id))')

    def __getitem__(self, name): return LocalCollection(self, name)
    def __getattr__(self, name):
        if name.startswith('_'): raise AttributeError(name)
        return self[name]
