"""Unified LangChain LLM configuration supporting both Groq and Google Gemini with streaming."""

from langchain_groq import ChatGroq
from langchain_google_genai import ChatGoogleGenerativeAI
from app.core.config import get_settings


class DualLLMProvider:
    """Provides streaming-capable LangChain chat models for Groq and Google Gemini."""

    def get_groq_model(self, model_override: str | None = None):
        settings = get_settings()
        if not settings.is_groq_configured:
            return None
        model_id = model_override or settings.groq_chat_model or "openai/gpt-oss-120b"
        return ChatGroq(
            api_key=settings.groq_api_key.strip(),
            model=model_id,
            temperature=0.2,
            streaming=True,
            timeout=settings.groq_timeout_seconds,
            max_retries=0,
        )

    def get_gemini_model(self, model_override: str | None = None):
        settings = get_settings()
        if not settings.is_gemini_configured:
            return None
        model_id = model_override or settings.gemini_model or "gemini-3-flash-preview"
        return ChatGoogleGenerativeAI(
            google_api_key=settings.gemini_api_key.strip(),
            model=model_id,
            temperature=0.2,
            streaming=True,
            timeout=settings.gemini_timeout_seconds,
            max_retries=1,
            transport="rest",
        )

    def get_primary_and_fallbacks(self) -> list[tuple[str, object]]:
        """Return ordered (provider_name, model_instance) pairs matching user requested models:
        1. openai/gpt-oss-120b (Primary reasoning)
        2. qwen/qwen3.8-27b (Multilingual specialist)
        3. openai/gpt-oss-20b (Fast companion)
        4. Gemini 2.5/3.8 Flash (Dual-provider backup)
        """
        settings = get_settings()
        models: list[tuple[str, object]] = []

        # 1. Primary Reasoning: openai/gpt-oss-120b
        primary_model_id = settings.groq_chat_model or "openai/gpt-oss-120b"
        groq_120b = self.get_groq_model(primary_model_id)
        if groq_120b is not None:
            models.append(("groq:gpt-oss-120b", groq_120b))

        # 2. Specialist: qwen/qwen3.8-27b
        qwen_model_id = settings.groq_specialist_model or "qwen/qwen3.8-27b"
        groq_qwen = self.get_groq_model(qwen_model_id)
        if groq_qwen is not None:
            models.append(("groq:qwen3.8-27b", groq_qwen))

        # 3. Fast Companion: openai/gpt-oss-20b
        fast_model_id = settings.groq_fast_model or "openai/gpt-oss-20b"
        groq_20b = self.get_groq_model(fast_model_id)
        if groq_20b is not None:
            models.append(("groq:gpt-oss-20b", groq_20b))

        # 4. Gemini Model Backups (configured model first, then verified active Flash fallbacks)
        gemini_candidates: list[str] = []
        for mid in [
            settings.gemini_model,
            "gemini-3-flash-preview",
            "gemini-3.5-flash-lite",
            "gemini-3.8-flash",
        ]:
            if mid and mid != "gemini-2.5-flash" and mid not in gemini_candidates:
                gemini_candidates.append(mid)
        for idx, gemini_model_id in enumerate(gemini_candidates):
            gemini_llm = self.get_gemini_model(gemini_model_id)
            if gemini_llm is not None:
                label = "gemini" if idx == 0 else f"gemini:{gemini_model_id}"
                models.append((label, gemini_llm))

        return models
