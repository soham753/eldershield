from types import SimpleNamespace
from scripts import check_mongodb


def test_diagnostic_checks_and_removes_synthetic_record(monkeypatch, capsys):
    records = {}
    class Collection:
        def insert_one(self, doc): records[doc['_id']] = doc
        def find_one(self, query): return records.get(query['_id'])
        def delete_one(self, query): records.pop(query['_id'], None)
    class Client:
        admin = SimpleNamespace(command=lambda operation: None)
        def __init__(self, *args, **kwargs): pass
        def __getitem__(self, name): return self if name == 'demo' else Collection()
        def close(self): pass
    monkeypatch.setattr(check_mongodb, 'get_settings', lambda: SimpleNamespace(effective_mongodb_uri='mongodb://secret', mongodb_db_name='demo'))
    monkeypatch.setattr(check_mongodb, 'MongoClient', Client)
    monkeypatch.setattr('sys.argv', ['check_mongodb', '--write-test'])
    assert check_mongodb.main() == 0
    assert not records
    assert 'secret' not in capsys.readouterr().out


def test_diagnostic_does_not_print_errors_containing_credentials(monkeypatch, capsys):
    monkeypatch.setattr(check_mongodb, 'get_settings', lambda: SimpleNamespace(effective_mongodb_uri='mongodb://secret', mongodb_db_name='demo'))
    def fail(*args, **kwargs): raise ValueError('secret')
    monkeypatch.setattr(check_mongodb, 'MongoClient', fail)
    monkeypatch.setattr('sys.argv', ['check_mongodb'])
    assert check_mongodb.main() == 1
    assert 'secret' not in capsys.readouterr().out
