"""Check MongoDB without printing credentials or personal records.

Run from eld_backend: python -m scripts.check_mongodb [--write-test]
"""
import argparse
import sys
from uuid import uuid4
from pymongo import MongoClient
from app.core.config import get_settings


def main() -> int:
    parser = argparse.ArgumentParser(description='Check the configured MongoDB connection.')
    parser.add_argument('--write-test', action='store_true', help='Create, read and delete a synthetic diagnostic record.')
    args = parser.parse_args()
    settings = get_settings()
    uri = settings.effective_mongodb_uri

    client = None
    try:
        client = MongoClient(uri, serverSelectionTimeoutMS=8000, connectTimeoutMS=5000)
        client.admin.command('ping')
        print('MongoDB connection: OK')
        if args.write_test:
            collection = client[settings.mongodb_db_name]['eldershield_connection_test']
            record_id = 'diagnostic-' + uuid4().hex
            inserted = False
            try:
                collection.insert_one({'_id': record_id, 'kind': 'synthetic-connection-test'})
                inserted = True
                if not collection.find_one({'_id': record_id}):
                    raise RuntimeError('Synthetic record was not returned')
                print('MongoDB write and read: OK')
            finally:
                if inserted:
                    try:
                        collection.delete_one({'_id': record_id})
                        print('Synthetic record cleanup: OK')
                    except Exception:
                        print('Could not remove the synthetic diagnostic record.')
                        raise
        return 0
    except Exception as exc:
        print('MongoDB check failed:', type(exc).__name__)
        print('Check the cluster status, network/IP access list, credentials and TLS settings. No credentials were printed.')
        return 1
    finally:
        if client is not None:
            client.close()


if __name__ == '__main__':
    sys.exit(main())
