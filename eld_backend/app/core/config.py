"""Application settings loaded from environment variables with safe zero-secret defaults."""

from functools import lru_cache
from pathlib import Path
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

    # Google Gemini credentials & speech models
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"
    gemini_tts_model: str = "gemini-2.5-flash-preview-tts"
    gemini_tts_fallback_model: str = "gemini-3.8-flash-tts"
    gemini_timeout_seconds: float = 12.0

    deepgram_api_key: str = ""
    deepgram_stt_model: str = "nova-3"
    deepgram_timeout_seconds: float = 12.0

    # MongoDB Atlas connection (leave blank for instant in-memory Demo Mode)
    mongodb_uri: str = ""
    mongodb_db_name: str = "eldershield"

    # CORS
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000,http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174"

    # Upload bounds
    max_audio_bytes: int = 10 * 1024 * 1024  # 10 MB

    model_config = SettingsConfigDict(
        env_file=(str(_ENV_FILE), ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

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
