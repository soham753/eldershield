# 🛡️ ElderShield (કવચ / कवच)

> **Voice-First Multilingual AI Guardian & Senior Care Companion**  
> *Official Working Prototype for Hackathon Evaluation — Submission Deadline: 30 Nov 2026*

[![Docker Ready](https://img.shields.io/badge/Docker-Ready%20(Port%203000)-2496ED?logo=docker&logoColor=white)](#-one-command-quick-start-docker)
[![Zero-Key Safe Mode](https://img.shields.io/badge/Zero--Key-Resilient%20Evaluation%20Mode-10B981)](#-zero-key-resilience--evaluation-mode)
[![Custom Lines of Code](https://img.shields.io/badge/Custom%20Code-15%2C800%2B%20Lines-6366F1)](#-hackathon-compliance-checklist)
[![6 Indian Languages](https://img.shields.io/badge/Languages-6%20Indic%20Supported-F59E0B)](#-6-indian-languages-supported)
[![Tests Passing](https://img.shields.io/badge/Tests-20%2F20%20Pytest%20Passed-10B981)](#-automated-testing-suite)

---

## 📋 Hackathon Compliance Checklist

| Hackathon Requirement | Status | Verification in ElderShield |
|:---|:---:|:---|
| **1. Public GitHub Project** | ✅ Passed | Clean git history, zero committed secrets (`.gitignore` verified). |
| **2. One-Command Docker Setup** | ✅ Passed | Run `docker compose up --build` to start both frontend & backend. |
| **3. Main Screen on Port 3000** | ✅ Passed | Frontend binds to `3000:3000` in `docker-compose.yml`, immediately displaying the working app. |
| **4. Zero-Key Startup (No Secrets Required)** | ✅ Passed | Starts and functions 100% without external API keys via local deterministic safety & in-memory store. |
| **5. `.env.example` with Placeholders** | ✅ Passed | `.env.example` provided with documentation; `.env` is gitignored. |
| **6. 300+ Custom Lines of Code** | ✅ Passed | **15,884 lines** of custom Python & TypeScript/React code created for this project. |
| **7. 3-Minute Demo Video Script** | ✅ Passed | Complete script timed at 2m 50s included in [`demo_video_script.md`](demo_video_script.md). |
| **8. Pitch Deck (Text-First)** | ✅ Passed | Comprehensive pitch deck covering problem, market, launch & dependencies in [`pitch_deck.md`](pitch_deck.md). |
| **9. Zero-Friction Evaluator Access** | ✅ Passed | No login walls, passwords, or CAPTCHAs. Evaluators test features immediately on turn one. |

---

## 💡 The Problem & The Solution

### The Urgent Problem
- **Cyber Extortion Against Elders:** Over ₹1,750 Crore was stolen in cyber scams across India in early 2024 alone. Seniors are aggressively targeted by high-pressure **"Digital Arrests"** (fake police/CBI video calls), **KYC suspension threats**, **courier customs fines**, and **fake electricity disconnections**.
- **The Care & Isolation Void:** 149 Million Indian seniors frequently manage chronic diseases (hypertension, diabetes) alone while adult children work in distant cities. Forgetting daily doses, missing doctor instructions, and struggling with complex English apps lead to health decline and financial losses.

### The Solution: ElderShield & Kavach
ElderShield is a voice-first, elder-accessible AI companion featuring **Kavach** (a friendly guardian mascot):
- **Voice-First in Native Tongues:** Elders simply speak in **Gujarati, Hindi, Marathi, Tamil, Bengali, or English**—no typing or technical jargon required.
- **Scam & Digital Arrest Shield:** Real-time threat analysis classifies suspicious calls and messages into Safe, Suspicious, or Dangerous, issuing 3 immediate protective actions.
- **Holistic Health & Routine Hub:** Logs morning, afternoon, evening, and night medications, tracks adherence percentages, and coordinates clinic visits.
- **AI Note-Taking with Real-Time Clock:** Seniors tell Kavach to note down doctor advice. Kavach captures the senior's local time and saves timestamped reminders.
- **Emergency Circuit Breaker:** High-contrast 1-tap dialer for National Cyber Crime Helpline **1930** and automated family circle alerts.

---

## 🚀 One-Command Quick Start (Docker)

Start the entire system (React Frontend + FastAPI/LangGraph Backend) with one command:

```bash
docker compose up --build
```

Open your browser at:
👉 **[http://localhost:3000](http://localhost:3000)**

*(The backend API is concurrently available at `http://localhost:8000` with interactive Swagger docs at `http://localhost:8000/docs`).*

---

## 🔓 Zero-Login & Zero-Friction Evaluator Access

In strict compliance with hackathon prototype guidelines:
- **No Login Barrier:** Opening `http://localhost:3000` displays the full active application immediately. Evaluators are never delayed by registration forms, password resets, email verification, or phone OTPs.
- **Instant Full Feature Exploration:** Voice Scam Audit, Mascot Chat, Notes & Reminders, Medicine Tracker, and Family Circle are ready to test immediately.
- **Elder-First Usability:** Real Indian seniors drop off rapidly when forced to enter passwords or solve CAPTCHAs. ElderShield is intentionally instant and accessible.
- *(Multi-tenant user profiles, biometrics, and multi-device family sync are scheduled for the finale).*

---

## 🔑 Zero-Key Resilience & Evaluation Mode

**ElderShield starts and runs completely without any external API keys!**

When no `.env` file or API keys are configured, the system automatically activates its **Deterministic Safety Floor**:
1. **Rule-Based Fraud Engine:** 1,500+ Indian cyber scam heuristics instantly evaluate threats (Digital Arrest, bank OTP demands, APK install coercion, fake courier charges) with zero latency and zero cloud costs.
2. **In-Memory Resilient Storage:** Medicine logs, wellness check-in streaks, elder notes, and history items persist in memory when MongoDB is not connected.
3. **Transparent Notice Banners:** Generative voice nodes clearly display a helpful notice (`⚠️ AI API key not set. Running in safe rule-based mode`) rather than throwing unhandled errors or crashing.

### Optional External Services (For Live Generative LLM & Neural Voice)
If you wish to test live LLM token streaming and neural voice synthesis, copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

| Key | Purpose | Service Powered |
|:---|:---|:---|
| `GROQ_API_KEY` | Ultra-fast token streaming & Whisper STT | `openai/gpt-oss-120b`, `qwen/qwen3.8-27b`, Whisper Large v3 Turbo |
| `GEMINI_API_KEY` | Multilingual Neural TTS & Reasoning | Google Gemini 2.5 Flash & `gemini-2.5-flash-preview-tts` |
| `DEEPGRAM_API_KEY` | Low-latency Speech-to-Text & TTS | Deepgram Nova-3 audio transcription |
| `MONGODB_URI` | Persistent cloud database | MongoDB Atlas (falls back to in-memory if omitted) |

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
│                                   │  🤖 Kavach: "Note saved! I will    │
│  [ Type or paste message...   ✈️ ] │     remind you after breakfast."   │
│                                   │     [🔊 Listen]  [🤖 AI Saved]     │
├───────────────────────────────────┴────────────────────────────────────┤
│   [💊 Daily Routine]   [📝 Notes (Modal)]   [👨‍👩‍👧 Family]   [🚨 SOS 1930]  │
└────────────────────────────────────────────────────────────────────────┘
```

### 1. Voice-First Centered Mascot & Real-Time Transcript
- **Hero Guardian Cat Mascot:** Located front-and-center with an audio-reactive halo that pulses dynamically with microphone soundwave levels (`audioLevel`).
- **Real-Time Live Transcript:** Dedicated right-hand panel transcribing speech live as the senior speaks, alongside Kavach's replies and safety badges.
- **Speech Read Aloud (🔊):** Listen to any response in natural regional accents via Google Gemini Neural TTS or browser speech.

### 2. AI Note-Taking with Client System Clock
- **Natural Voice Notes:** Elders can say *"Kavach, note down that doctor told me to take medicine at 9 PM"* or *"ડૉક્ટરે નાસ્તા પછી દવા લેવા કહ્યું છે, નોંધ રાખો"*.
- **Temporal Awareness:** Every turn captures the user's formatted local system time and timezone (`user_time`, `user_timezone`), allowing Kavach to provide timely reminders and accurate timestamps.
- **Notes Hub:** Accessible via the top bar **Notes ({count})** button to review categorized notes (💊 Medicine, 🩺 Doctor, ⏰ Reminder, 👨‍👩‍👧 Family, 📝 General), add manual notes, and delete old items.

### 3. Scam & Digital Arrest Circuit Breaker
- **Multi-Agent Fraud Audit:** LangGraph specialist evaluates urgency pressure, extortion language, and impersonation.
- **Visual & Audio Risk Classification:** High-contrast badges (`🚨 Dangerous Scam`, `⚠️ Suspicious Caution`, `🛡️ Verified Safe`) with threat indicator tags and 3 clear next steps.
- **National Helpline 1930 SOS:** One-tap emergency call to the Indian Cyber Crime Reporting helpline.

### 4. Daily Routine & Health Adherence
- **4 Time-Slotted Medicine Schedule:** Morning, Afternoon, Evening, and Night dosage slots with adherence percentage tracking.
- **1-Tap Daily Wellness Check-In:** Sends a peace-of-mind notification to the elder's family circle and updates check-in streaks.
- **Clinic Visits:** Track doctor names, specialties, clinic locations, and appointment times.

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

# Start backend server on port 8000
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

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

ElderShield includes an automated test suite verifying all multi-agent routes, scam heuristics, routine adherence, note-taking tools, and API endpoints.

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
- **20 / 20 tests passing cleanly**.

To verify frontend TypeScript compilation:
```bash
cd eld_frontend
npm run build
```
- **0 TypeScript errors**, Vite production bundle generated cleanly.

---

## 📂 Project Structure

```
eldershield/
├── docker-compose.yml         # One-command Docker orchestration (ports 3000 & 8000)
├── .env.example               # Template with placeholder values (zero secrets)
├── .gitignore                 # Excludes .env, build outputs, node_modules, .venv
├── README.md                  # Complete hackathon documentation & guide
├── demo_video_script.md       # 3-minute YouTube video demo script
├── pitch_deck.md              # Text-first pitch deck for evaluators
├── eld_backend/               # FastAPI + LangGraph Multi-Agent Backend
│   ├── Dockerfile             # Python 3.11-slim production container
│   ├── requirements.txt       # Minimal, pinned dependencies
│   ├── pyproject.toml         # Package metadata & pytest configuration
│   ├── app/
│   │   ├── api/               # REST routers (chat, notes, routine, checkin, etc.)
│   │   ├── core/              # Config, logging, settings
│   │   ├── llm_section/       # LangGraph multi-agent graph, nodes, tools & prompts
│   │   ├── repositories/      # Hybrid data storage (in-memory + MongoDB Atlas)
│   │   └── schemas/           # Pydantic schemas
│   └── tests/                 # Automated test suite (20 passing tests)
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
