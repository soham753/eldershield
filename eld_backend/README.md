# ElderShield Backend (`eld_backend`)

FastAPI + LangGraph + Groq Whisper/LLM + MongoDB Atlas backend for **ElderShield — Voice-First AI Scam Protection Companion**.

## Features
- **Zero-Secret Demo Mode:** Starts cleanly without any `.env` or API keys using deterministic multilingual safety rules (`gu`, `hi`, `en`) and in-memory fallback storage.
- **Hybrid LangGraph Workflow:** `classify_intent → extract_indicators → analyze_scam → validate_risk → generate_guidance`. Deterministic `HIGH` risk flags (OTP, Digital Arrest, Remote-Access apps, Courier/Customs) can never be downgraded by an LLM.
- **MongoDB Atlas Ready:** Connects automatically when `MONGODB_URI` is set in `.env`, verifying indexes idempotently on startup.
- **Privacy First:** Raw audio bytes from `POST /api/v1/voice/turn` are processed in memory and never stored or logged.

## Setup & Run

**Windows (PowerShell):**
```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\python.exe -m app.main
```

**macOS / Linux:**
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python -m app.main
```

Run these commands from `eld_backend`. The server listens on `127.0.0.1:8000` and automatically reloads when Python files in `app` change. Stop any server already using port 8000 first. If starting Uvicorn directly, add `--reload` to enable the same development behavior.

Docker uses its own Uvicorn command and does not auto-reload. From the repository root, run `docker compose up --build` after backend changes to rebuild and restart the containers.

- **API Docs:** http://localhost:8000/docs
- **Health Check:** http://localhost:8000/api/v1/health

## Optional Environment Variables (`.env`)
Copy `.env.example` to `.env`:
- `MONGODB_URI`: MongoDB Atlas connection string (`mongodb+srv://...`)
- `MONGODB_DB_NAME`: Database name (default `eldershield`)
- `GROQ_API_KEY`: Optional Groq API key (kept strictly server-side)
- `GROQ_STT_MODEL`: Default `whisper-large-v3-turbo`
- `GROQ_CHAT_MODEL`: Default `llama-3.3-70b-versatile`

## API Endpoints (`/api/v1`)
- `GET /api/v1/health` — Service & provider readiness
- `POST /api/v1/voice/turn` — Multipart audio utterance transcription & scam analysis
- `POST /api/v1/analyze/text` — Text/SMS/WhatsApp scam analysis
- `GET /api/v1/history` & `GET /api/v1/history/{id}` — Previous scam checks
- `GET /api/v1/contacts` & `POST /api/v1/contacts` — Trusted family contacts
- `POST /api/v1/alerts/preview` — Consent-gated simulated family alert preview

## Run Tests
```powershell
.\.venv\Scripts\python.exe -m pytest -v
```
