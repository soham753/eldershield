# ElderShield Frontend (`eld_frontend`)

Senior-First, Voice-First AI Scam Protection Companion built with **React 18 + Vite + TypeScript + Tailwind CSS**.

Designed specifically for elderly citizens in India (55+) across **Gujarati (`gu`)**, **Hindi (`hi`)**, and **English (`en`)** to safeguard them against digital fraud, fake police threats ("Digital Arrest"), banking OTP scams, and courier fraud.

---

## UI/UX Expert Design Architecture

1. **Companion, Not Software:**
   - Grounded in an organic warm linen canvas (`#FAF7F2`), deep authoritative navy (`#0B1C30`), soothing reassurance emerald (`#059669`), alert crimson (`#DC2626`), and caution amber (`#D97706`).
   - Generous typography (`18px-19px` base, `24px-36px` display headers in Fraunces & Noto Sans), high-contrast text (> 7:1 ratio, WCAG AAA compliant), and tactile button targets (min `56px-64px`).

2. **The "Hero Breathing Voice Orb":**
   - 170px central pulsating microphone with dual ripple aura waves (`animate-ripple-1`, `animate-ripple-2`).
   - One unmistakable focal action: *"અહીં અડકો અને બોલો / यहाँ दबाएं और बोलें / Tap Here and Speak"*.

3. **Active Listening Atmosphere:**
   - Serene, distraction-free backdrop (`bg-navy-950/92 backdrop-blur-md`).
   - 7-bar dynamic soundwave equalizer responding live to mic amplitude.
   - 2000ms silence tolerance tailored for elder speech pauses, plus big tactile *"✓ વાત પૂરી થઈ (Done Speaking)"* and *"✕ રદ કરો (Cancel)"* buttons.

4. **Traffic-Light Clarity Verdict:**
   - 🚨 **HIGH RISK (100% Scam)**: Immediate clear warning in bold vermilion/crimson.
   - ⚠️ **MEDIUM RISK (Suspicious)**: Warm amber caution advice.
   - 🛡️ **SAFE (No Threat)**: Reassuring emerald safety verdict.

5. **Spoken Voice Guidance First:**
   - Built-in audio explanation player (`🔊 Listen in Mother Tongue`) with live audio bar animation so elders who cannot read small text can simply listen to ElderShield speak.

6. **Action & Family Safety Center:**
   - 1-tap consent-gated **Family Safety Alert** drawer with clear recipient and message preview.
   - Direct 1-tap dial for **National Cybercrime Helpline 1930**.
   - Interactive **Scam Radar Feed** with 1-click test triggers for India's top 3 scams (Digital Arrest, Bank KYC block, Courier narcotics scam).

---

## Setup & Run Commands

Run inside the `eld_frontend` directory:

```bash
npm install
npm run dev
```

*(On Windows PowerShell, use `npm.cmd install` and `npm.cmd run dev` if execution policy is restricted.)*

- **Frontend URL:** http://localhost:5173
- **Backend API target:** `http://localhost:8000` (configurable via `VITE_API_BASE_URL` in `.env`)

---

## Production Build

```bash
npm run build
```

Build outputs production-optimized, tree-shaken static assets in `dist/`.
