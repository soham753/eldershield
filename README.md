# 🛡️ ElderShield (કવચ / कवच)

> **Voice-First Multilingual AI Guardian & Senior Care Companion**  
> *Official Working Prototype for Hackathon Evaluation — Submission Deadline: 30 Nov 2026*

[![Docker configuration](https://img.shields.io/badge/Docker-configuration%20included-2496ED?logo=docker&logoColor=white)](#-one-command-quick-start-docker)
[![Zero-Key Safe Mode](https://img.shields.io/badge/Zero--Key-Resilient%20Evaluation%20Mode-10B981)](#-zero-key-resilience--evaluation-mode)
[![6 Indian Languages](https://img.shields.io/badge/Languages-6%20Indic%20Supported-F59E0B)](#-6-indian-languages-supported)

---

## 📋 Hackathon Compliance Checklist

| Hackathon Requirement | Status | Verification in ElderShield |
|:---|:---:|:---|
| **Public GitHub project** | Verify | Confirm repository visibility and that no secrets are tracked before submission. |
| **Docker setup and port 3000** | Configured | Run `docker compose up --build` in a clean environment and verify the main screen; the clean launch has not yet been verified. |
| **No-key startup** | Implemented | Rule-based checks and the bundled MongoDB service do not require keys; generative AI and cloud speech require working providers. Verify a clean Docker launch without an `.env` file. |
| **Environment example** | Included | `.env.example` documents optional configuration; never commit real secrets. |
| **Original code** | Verify | Confirm the submission meets the organizer's 300-line requirement. |
| **Demo video and PDF deck** | Outstanding | Record and upload a public or unlisted video of at most three minutes and prepare the text-readable pitch PDF. |

---

## 💡 The Problem & The Solution

### The Urgent Problem
- **Cyber scams:** Older adults may encounter high-pressure impersonation, KYC threats and suspicious requests for money or credentials.
- **Everyday care:** Some people need simple, accessible tools to keep notes and review routine information.

### The Solution: ElderShield & Kavach
ElderShield is a voice-first, elder-accessible AI companion featuring **Kavach** (a friendly guardian mascot):
- **Voice-First in Native Tongues:** Elders simply speak in **Gujarati, Hindi, Marathi, Tamil, Bengali, or English**—no typing or technical jargon required.
- **Scam & Digital Arrest Shield:** Rule-based and optional AI analysis highlight possible warning signs; a low-risk result does not establish safety.
- **Routine Hub:** Records medicine intake and appointments; it does not book appointments or provide medicine schedule setup.
- **AI Note-Taking with Real-Time Clock:** Seniors tell Kavach to note down doctor advice. Kavach captures the senior's local time and saves timestamped reminders.
- **Cybercrime help:** A one-tap dialer for the **1930 cybercrime reporting line** and family alert previews. No alert is sent automatically.

---

## 🚀 One-Command Quick Start (Docker)

Start the entire system (React frontend, FastAPI backend, and MongoDB) with one command:

```bash
docker compose up --build
```

The Docker backend runs without auto-reload. After changing backend files or dependencies, rebuild and restart with `docker compose up --build`. For backend auto-reload during local development, use the command below without Docker.

When `MONGODB_URI` is configured in an `.env` file, Docker uses that database. Otherwise, it connects to its bundled MongoDB service, whose named volume survives normal container restarts. `docker compose down -v` deletes that volume. Data is not automatically copied between separate databases.

Open your browser at:
👉 **[http://localhost:3000](http://localhost:3000)**

*(The backend API is concurrently available at `http://localhost:8000` with interactive Swagger docs at `http://localhost:8000/docs`).*

---

## 🔓 Zero-Login & Zero-Friction Evaluator Access

In strict compliance with hackathon prototype guidelines:
- **No Login Barrier:** Opening `http://localhost:3000` displays the full active application immediately. Evaluators are never delayed by registration forms, password resets, email verification, or phone OTPs.
- **Demo access:** The prototype has no login. Use synthetic data and do not expose this unauthenticated demo with real personal or medical information.
- **Elder-first interface:** Large controls, language choices, speech controls and text-size settings support the prototype's accessible design.
- *(Multi-tenant user profiles, biometrics, and multi-device family sync are scheduled for the finale).*

---

## 🔑 Zero-Key Resilience & Evaluation Mode

**ElderShield is designed to start without external API keys.**

When no `.env` file or API keys are configured, the system automatically activates its **Deterministic Safety Floor**:
1. **Rule-based checks:** Local patterns identify some warning signs, but can miss scams or flag benign text.
2. **MongoDB storage:** Docker starts MongoDB with a persistent volume. If MongoDB is unavailable, saving and retrieving records is unavailable until it reconnects.
3. **Provider limits:** General AI chat and AI-driven note creation require an available provider. Browser speech depends on the browser and installed voices.

### Optional External Services (For Live Generative LLM & Neural Voice)
If you wish to test live LLM token streaming and neural voice synthesis, copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

| Key | Purpose | Service Powered |
|:---|:---|:---|
| `GROQ_API_KEY` | Ultra-fast token streaming & Whisper STT | `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, Whisper Large v3 Turbo |
| `GEMINI_API_KEY` | Optional AI reasoning | Google Gemini language model |
| `DEEPGRAM_API_KEY` | Low-latency Speech-to-Text & TTS | Deepgram Nova-3 audio transcription |
| `MONGODB_URI` | MongoDB connection | Used for local and Docker runs; if blank, Docker uses its bundled MongoDB service |

---

## 🌟 Key Application Features

```
┌────────────────────────────────────────────────────────────────────────┐
│                        ELDER SHIELD DASHBOARD                          │
├───────────────────────────────────┬────────────────────────────────────┤
│   🎙️ CENTER STAGE (Mascot & Voice) │  📜 RIGHT PANEL (Live Transcript)  │
│                                   │                                    │
│          /\_/\                    │  ● Live                            │
│         ( o.o )   "Online &       │  ────────────────────────────────  │
│          > ^ <     Guarding you"  │  🎙️ You: "Doctor told me to take   │
│                                   │     BP medicine after breakfast"   │
│     [🎙️ 76px TAP TO SPEAK]        │                                    │
│                                   │  🤖 Kavach: "Note saved."          │
│  [ Type or paste message...   ✈️ ] │  Reminders appear while app open. │
│                                   │     [🔊 Listen]  [🤖 AI Saved]     │
├───────────────────────────────────┴────────────────────────────────────┤
│   [💊 Daily Routine]   [📝 Notes (Modal)]   [👨‍👩‍👧 Family]   [🚨 SOS 1930]  │
└────────────────────────────────────────────────────────────────────────┘
```

### 1. Voice-First Centered Mascot & Real-Time Transcript
- **Guardian mascot:** A voice stage with audio-reactive microphone feedback.
- **Real-Time Live Transcript:** Dedicated right-hand panel transcribing speech live as the senior speaks, alongside Kavach's replies and safety badges.
- **Speech Read Aloud (🔊):** Uses Deepgram when configured, with browser speech fallback where available.

### 2. AI Note-Taking with Client System Clock
- **Natural Voice Notes:** Elders can say *"Kavach, note down that doctor told me to take medicine at 9 PM"* or *"ડૉક્ટરે નાસ્તા પછી દવા લેવા કહ્યું છે, નોંધ રાખો"*.
- **Time context:** Chat sends the user's local time and timezone. Reminders appear only while the app is open; background delivery is not implemented.
- **Notes Hub:** Accessible via the top bar **Notes ({count})** button to review categorized notes (💊 Medicine, 🩺 Doctor, ⏰ Reminder, 👨‍👩‍👧 Family, 📝 General), add manual notes, and delete old items.

### 3. Scam & Digital Arrest Circuit Breaker
- **Multi-Agent Fraud Audit:** LangGraph specialist evaluates urgency pressure, extortion language, and impersonation.
- **Visual & Audio Risk Classification:** Results include warning signs and guidance. Low/uncertain results require independent verification.
- **National Helpline 1930 SOS:** One-tap emergency call to the Indian Cyber Crime Reporting helpline.

### 4. Daily Routine & Health Adherence
- **Medicine intake:** Morning, afternoon, evening and night slots can display intake records. Schedule creation is not available in this prototype.
- **Daily wellness check-in:** Records a check-in and streak. It does not send a family notification.
- **Clinic visits:** Store appointment details locally; this does not book a clinic visit.

### 5. 6 Indian Languages Supported
Native translations, prompts, and audio guidance across:
- **ગુજરાતી (Gujarati)**
- **हिन्दी (Hindi)**
- **मराठी (Marathi)**
- **தமிழ் (Tamil)**
- **বাংলা (Bengali)**
- **English**

---

## 🏗️ Multi-Agent Architecture (LangGraph)

```mermaid
flowchart TD
    User["Elder Voice / Text Input (with Local System Time)"] --> Router{"Heuristic & Intent Router"}
    
    Router -->|"Scam / Threat Keywords"| ScamAgent["Scam Audit Agent\n(Groq gpt-oss-120b)"]
    Router -->|"Medicine / Routine / Notes"| HealthAgent["Health & Care Agent\n(Tools: save_note, log_medicine)"]
    Router -->|"Confusing Bank SMS"| SimplifyAgent["Message Simplifier Agent\n(Plain Language Explainer)"]
    Router -->|"Money Lost / Threat Coercion"| EmergencyAgent["Emergency Family Agent\n(1930 & Contact SOS)"]
    Router -->|"Safety Questions"| EduAgent["Education Specialist\n(Scam Prevention Tips)"]
    Router -->|"General Greeting / Chat"| CompanionAgent["Friendly Companion Agent\n(Kavach Guard Cat)"]

    ScamAgent --> State["Shared Agent State\n(Risk Level, Actions, Indicators, Notes)"]
    HealthAgent --> State
    SimplifyAgent --> State
    EmergencyAgent --> State
    EduAgent --> State
    CompanionAgent --> State

    State --> Output["SSE Streaming Response + Neural Voice Synthesis"]
```

---

## 🛠️ Local Development (Without Docker)

### Prerequisites
- Python 3.11+
- Node.js 18+ & npm

### 1. Backend Setup
```bash
cd eld_backend

# Create virtual environment
python -m venv .venv

# Activate virtual environment
# Windows (PowerShell):
.\.venv\Scripts\Activate.ps1
# Linux / macOS:
source .venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# Start the backend on port 8000 with automatic reload
python -m app.main
```

The development server watches the backend `app` directory and restarts when its Python files change. Stop any server already using port 8000 before starting it. If you run Uvicorn directly instead, add `--reload` to its command.

### 2. Frontend Setup
```bash
cd eld_frontend

# Install dependencies
npm install

# Start Vite dev server on port 5173
npm run dev
```

Visit `http://localhost:5173` to test the application locally.

---

## 🧪 Automated Testing Suite

The backend suite covers selected safety rules, API flows, storage and provider fallbacks. It does not replace browser, accessibility or live-provider testing.

```bash
cd eld_backend
python -m pytest -v
```

**Results:**
- ✅ `test_multiagent_chat.py`: Multi-agent streaming & fallback routing
- ✅ `test_notes.py`: Note creation, retrieval, deletion & tool invocation
- ✅ `test_routine_and_checkin.py`: Medication logging & adherence calculation
- ✅ `test_rules.py`: Indian fraud heuristic matching (Digital Arrest, KYC, Courier)
- ✅ `test_analysis_api.py`: Synchronous scam text evaluation & threat scoring
- Run the command above to see results for your checkout.

To verify frontend TypeScript compilation:
```bash
cd eld_frontend
npm run build
npm test
```

---

## 📂 Project Structure

```
eldershield/
├── docker-compose.yml         # One-command Docker orchestration (ports 3000 & 8000)
├── .env.example               # Template with placeholder values (zero secrets)
├── .gitignore                 # Excludes .env, build outputs, node_modules, .venv
├── README.md                  # Complete hackathon documentation & guide
├── eld_backend/               # FastAPI + LangGraph Multi-Agent Backend
│   ├── Dockerfile             # Python 3.11-slim production container
│   ├── requirements.txt       # Minimal, pinned dependencies
│   ├── pyproject.toml         # Package metadata & pytest configuration
│   ├── app/
│   │   ├── api/               # REST routers (chat, notes, routine, checkin, etc.)
│   │   ├── core/              # Config, logging, settings
│   │   ├── llm_section/       # LangGraph multi-agent graph, nodes, tools & prompts
│   │   ├── repositories/      # Data access for MongoDB
│   │   └── schemas/           # Pydantic schemas
│   └── tests/                 # Backend tests
└── eld_frontend/              # React 18 + TypeScript + Vite Frontend
    ├── Dockerfile             # Multi-stage build (Node 20 -> Nginx on port 3000)
    ├── nginx.conf             # Reverse-proxy configuration for /api/ routes
    ├── package.json           # Dependencies and build scripts
    └── src/
        ├── components/        # Character mascot, Navigation, SOS, Modals
        ├── features/          # Voice processing (Voicera Web Speech & Audio API)
        ├── i18n/              # 6 Indic languages (gu, hi, mr, ta, bn, en)
        ├── pages/             # CheckPage (Voice Stage), RoutinePage, FamilyPage, etc.
        └── services/          # API client with automatic port detection
```

---

## 📄 License & Attribution

Built with ❤️ during the Hackathon to safeguard and empower our elders.  
National Cyber Crime Helpline: **1930** | [cybercrime.gov.in](https://cybercrime.gov.in)
