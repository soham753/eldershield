"""Application settings loaded from environment variables with safe zero-secret defaults."""

from functools import lru_cache
from pathlib import Path
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_BASE_DIR = Path(__file__).resolve().parent.parent.parent
_ENV_FILE = _BASE_DIR / ".env"


class Settings(BaseSettings):
    app_name: str = "ElderShield API"
    app_version: str = "1.0.0"
    api_v1_prefix: str = "/api/v1"

    # Groq credentials & models
    groq_api_key: str = ""
    groq_chat_model: str = "openai/gpt-oss-120b"
    groq_specialist_model: str = "qwen/qwen3.8-27b"
    groq_fast_model: str = "openai/gpt-oss-20b"
    groq_stt_model: str = "whisper-large-v3-turbo"
    groq_stt_fallback_model: str = "whisper-large-v3"
    groq_timeout_seconds: float = 12.0

    # Google Gemini credentials & language model
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3-flash-preview"
    gemini_timeout_seconds: float = 12.0

    deepgram_api_key: str = ""
    deepgram_stt_model: str = "nova-3"
    deepgram_timeout_seconds: float = 12.0
    deepgram_tts_deadline_seconds: float = 15.0
    # Preserve project-root values when a backend env file contains blank keys.
    root_groq_api_key: str = ""
    root_gemini_api_key: str = ""
    root_deepgram_api_key: str = ""

    # An empty URI uses MongoDB on localhost (Docker supplies its service URI).
    mongodb_uri: str = ""
    mongodb_root_uri: str = ""
    mongodb_db_name: str = "eldershield"
    mongodb_default_uri: str = "mongodb://127.0.0.1:27017"

    # CORS
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174"

    # Upload bounds
    max_audio_bytes: int = 10 * 1024 * 1024  # 10 MB

    model_config = SettingsConfigDict(
        # Resolve both files independently of the current working directory.
        # The backend-specific file takes precedence over the project-root file.
        env_file=(str(_BASE_DIR.parent / ".env"), str(_ENV_FILE)),
        env_file_encoding="utf-8",
        env_ignore_empty=True,
        extra="ignore",
    )

    @model_validator(mode="after")
    def use_root_provider_keys(self):
        for provider in ("groq", "gemini", "deepgram"):
            key = f"{provider}_api_key"
            if not getattr(self, key).strip():
                setattr(self, key, getattr(self, f"root_{key}"))
        return self

    @property
    def effective_mongodb_uri(self) -> str:
        configured = self.mongodb_uri.strip() or self.mongodb_root_uri.strip()
        default_uri = self.mongodb_default_uri.strip() or "mongodb://127.0.0.1:27017"
        if configured:
            is_loopback = (
                configured.startswith("mongodb://127.0.0.1")
                or configured.startswith("mongodb://localhost")
            )
            default_is_remote = (
                default_uri
                and not default_uri.startswith("mongodb://127.0.0.1")
                and not default_uri.startswith("mongodb://localhost")
            )
            if is_loopback and default_is_remote:
                return default_uri
            return configured
        return default_uri

    @property
    def is_groq_configured(self) -> bool:
        return bool(self.groq_api_key and self.groq_api_key.strip())

    @property
    def is_gemini_configured(self) -> bool:
        return bool(self.gemini_api_key and self.gemini_api_key.strip())

    @property
    def is_deepgram_configured(self) -> bool:
        return bool(self.deepgram_api_key and self.deepgram_api_key.strip())

    @property
    def is_ai_configured(self) -> bool:
        return self.is_groq_configured or self.is_gemini_configured

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
