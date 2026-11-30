import json
import os
from pathlib import Path
import shutil
import subprocess

import pytest

from app.core.config import Settings


def test_local_env_files_have_stable_precedence(tmp_path, monkeypatch):
    root_env = tmp_path / 'root.env'
    backend_env = tmp_path / 'backend.env'
    root_env.write_text('MONGODB_URI=mongodb://root:27017\n', encoding='utf-8')
    backend_env.write_text('MONGODB_URI=mongodb://backend:27017\n', encoding='utf-8')
    monkeypatch.delenv('MONGODB_URI', raising=False)
    monkeypatch.chdir(tmp_path)
    env_files = (str(root_env), str(backend_env))
    assert Settings(_env_file=env_files).mongodb_uri == 'mongodb://backend:27017'
    monkeypatch.setenv('MONGODB_URI', 'mongodb://shell:27017')
    assert Settings(_env_file=env_files).mongodb_uri == 'mongodb://shell:27017'
    assert all(Path(path).is_absolute() for path in Settings.model_config['env_file'])


def test_docker_default_never_overrides_configured_uri():
    assert Settings(_env_file=None, mongodb_uri='mongodb://atlas:27017', mongodb_default_uri='mongodb://mongodb:27017').effective_mongodb_uri == 'mongodb://atlas:27017'
    assert Settings(_env_file=None, mongodb_uri='', mongodb_root_uri='mongodb://root:27017', mongodb_default_uri='mongodb://mongodb:27017').effective_mongodb_uri == 'mongodb://root:27017'
    assert Settings(_env_file=None, mongodb_uri='', mongodb_root_uri='', mongodb_default_uri='mongodb://mongodb:27017').effective_mongodb_uri == 'mongodb://mongodb:27017'


def test_blank_backend_provider_key_uses_root_value():
    settings = Settings(_env_file=None, groq_api_key='', root_groq_api_key='test-root')
    assert settings.groq_api_key == 'test-root'
    settings = Settings(_env_file=None, groq_api_key='test-backend', root_groq_api_key='test-root')
    assert settings.groq_api_key == 'test-backend'


@pytest.mark.parametrize('configured', [True, False])
def test_compose_uses_env_uri_or_docker_default(tmp_path, configured):
    docker = shutil.which('docker')
    if not docker:
        pytest.skip('Docker CLI is not installed')
    try:
        compose_probe = subprocess.run(
            [docker, 'compose', 'version'],
            capture_output=True,
            text=True,
            timeout=10,
        )
    except OSError:
        pytest.skip('Docker CLI cannot be executed in this environment')
    if compose_probe.returncode != 0:
        pytest.skip('Docker Compose plugin is unavailable or inaccessible')
    root = Path(__file__).resolve().parents[2]
    (tmp_path / 'docker-compose.yml').write_text((root / 'docker-compose.yml').read_text(encoding='utf-8'), encoding='utf-8')
    (tmp_path / 'eld_backend').mkdir()
    (tmp_path / 'eld_frontend').mkdir()
    if configured:
        (tmp_path / 'eld_backend' / '.env').write_text('MONGODB_URI=mongodb://external:27017\n', encoding='utf-8')
    env = os.environ.copy()
    env.pop('MONGODB_URI', None)
    result = subprocess.run(
        [docker, 'compose', 'config', '--format', 'json'],
        cwd=tmp_path, env=env, capture_output=True, text=True, timeout=30,
    )
    assert result.returncode == 0, 'Docker Compose configuration could not be rendered'
    config = json.loads(result.stdout)
    backend_env = config['services']['backend']['environment']
    assert backend_env['MONGODB_DEFAULT_URI'] == 'mongodb://mongodb:27017'
    assert backend_env.get('MONGODB_URI') == ('mongodb://external:27017' if configured else None)
    assert config['services']['backend']['depends_on']['mongodb']['condition'] == 'service_healthy'
