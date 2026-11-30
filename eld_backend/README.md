# ElderShield Backend (`eld_backend`)

FastAPI + LangGraph + Groq Whisper/LLM + MongoDB Atlas backend for **ElderShield — Voice-First AI Scam Protection Companion**.

## Features
- **Zero-Secret Demo Mode:** Starts cleanly without any `.env` or API keys using deterministic multilingual safety rules (`gu`, `hi`, `en`) and MongoDB storage (the Docker setup includes MongoDB).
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

To run the backend locally against the Docker MongoDB service, start Docker Desktop and run `docker compose up -d mongodb` from the repository root. Then, in the backend Windows Command Prompt, run `set "MONGODB_URI=mongodb://127.0.0.1:27017"` before starting the backend. This setting applies only to that terminal and overrides an Atlas URI in `.env`. The Docker MongoDB port is bound to localhost only. Its data is separate from Atlas and any old SQLite data.

- **API Docs:** http://localhost:8000/docs
- **Health Check:** http://localhost:8000/api/v1/health

## Optional Environment Variables (`.env`)
Copy `.env.example` to `.env`:
- `MONGODB_URI`: MongoDB connection string (`mongodb+srv://...` for Atlas); used locally and in Docker. When blank, the backend uses `mongodb://127.0.0.1:27017` locally or the bundled MongoDB service in Docker.
- `MONGODB_DB_NAME`: Database name (default `eldershield`)
- Local settings load the project-root `.env` first and then `eld_backend/.env`; the backend file wins if both define a value. Shell environment variables take precedence locally. Docker Compose passes both optional files to the container (backend file last); they are not copied into the image. Restart the backend or recreate the container after changing either file.
- The MongoDB URI is used for saving and retrieving records when the connection succeeds. Check `/api/v1/health`: `storage_backend` must be `mongodb` and `mongodb_connected` must be `true`.
- MongoDB is required for storage. If it is unreachable, storage operations fail until it reconnects. Previously saved SQLite data is not automatically imported. Docker starts a MongoDB container and stores its data in a named volume; without Docker, run MongoDB locally or configure an Atlas URI.
- To test connectivity without printing the connection string, run `python -m scripts.check_mongodb`. Add `--write-test` to create, read and remove one synthetic diagnostic record.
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
