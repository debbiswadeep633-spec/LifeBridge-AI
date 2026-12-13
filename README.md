# LIFEBridge AI – From Crisis to Action

**LIFEBridge AI** is a high-contrast, daylight-ready multimodal crisis triage and dispatch web application powered by the Google Gemini API (`@google/genai`). It transforms chaotic real-world crisis inputs—unstructured English, Hindi, or Hinglish text, photographs/screenshots, and recorded or uploaded voice messages—into evidence-attributed situation briefs, operator-ready `112 / 108` call scripts, phased action checklists with spoken audio readouts, verified emergency resource connections, and low-bandwidth shareable dispatch reports.

---

## Core Capabilities

1. **Multimodal Smart Intake (Text, Photos, Voice, GPS)**
   - Accepts English, Hindi (Devanagari), and Hinglish reports alongside up to 4 photographs/screenshots (automatically compressed client-side via Canvas to max 1280px JPEG at 0.8 quality) and live microphone recordings or uploaded audio clips.
   - Optional browser GPS capture attaches exact latitude/longitude coordinates for emergency dispatch and Google Maps pins.
   - Ships with 3 bundled local sample scenarios in `/public/samples/` (flooded school street, Hindi highway accident, missing senior with conflicting station rumour) with zero reliance on external image hosts.

2. **Evidence-Attributed AI Triage & Rumour Separation**
   - Uses Gemini structured JSON output (`responseSchema`) to produce bilingual (`English` + `हिन्दी`) triage in a single pass.
   - Explicitly separates incoming signals into three tracks:
     - **Directly Observed Facts** tagged with source provenance (`Photo` · `Voice` · `Text`)
     - **AI-Inferred Risks (Unverified)** tagged with source provenance (`Photo` · `Voice` · `Text`)
     - **Rumours & Unverified Claims** (isolating forwarded WhatsApp messages or conflicting guesses with on-ground verification prompts)

3. **Evolving Live Incident Updates (`+ Add Live Update`)**
   - Append follow-up text, fresh photographs, or new Hindi/English voice notes to any active incident.
   - Gemini re-triages using prior incident context plus new evidence, records a timestamped timeline entry, preserves completed checklist items, and surfaces a clear **Update Delta** (`Escalated`, `Resolved`, `New Findings`).

4. **Operator-Ready 112 / 108 Call Script & 2-Tier Verified Resources**
   - **3-Line Emergency Call Script** (English & Hindi): Gives a panicked caller the exact words to read aloud when `112` or `108` answers (location, people at risk, primary hazard).
   - **Tier 1 — Verified Official India Helplines**: Deterministic curated directory (`112` ERSS, `108` Ambulance/Disaster, `1078` NDMA, `1070` Relief Commissioner, `1077` District EOC, `1098` Childline, `100` Police, `101` Fire, `102` Ambulance, `1033` NHAI Highway, `1073` Road Accident, `181` Women Helpline, `14567` Elderline, `1906` LPG Leak, `139` Railways) with `tel:` dial links and official `gov.in` portals.
   - **Tier 2 — Parallel Web-Grounded Local Aid**: Automatically runs Gemini Google Search grounding (`googleSearch`) in parallel when a location is provided to locate real municipal control rooms, shelters, and NGOs. Strictly forbids fabricating local phone numbers—only verbatim numbers found in grounded results are shown alongside clickable source URLs.

5. **Action Planner & Spoken Safety Briefings (Gemini TTS)**
   - Interactive phased checklists (`Immediate Safety`, `Coordination & Aid`, `Follow-Up`) persisted in browser `localStorage`.
   - Concise 3–4 sentence spoken briefings generated on-demand via Gemini Text-to-Speech (`gemini-3.8-flash-lite-tts` over `v1beta`) in English or Hindi.

6. **Low-Bandwidth Bilingual Dispatch & Failure Safeguards**
   - Export reports in **English**, **हिन्दी**, or **Bilingual (EN + HI)** via Copy for WhatsApp, **1-Tap SMS (`sms:`)** with embedded Google Maps GPS pin, Copy Full Text, JSON Download, or Print / Save PDF.
   - **Graceful API-Failure Fallback**: If triage fails or times out, the app immediately renders quick-dial Tier 1 India emergency numbers (`112`, `108`, `1070`, `1098`) alongside a Retry control so safety actions are never blocked.

---

## Architecture & Gemini Integration

All `@google/genai` SDK calls execute strictly server-side through the Express backend (`server.ts`), keeping `GEMINI_API_KEY` out of browser bundles.

| Endpoint | Purpose | Default Gemini Model (Env Override) |
| :--- | :--- | :--- |
| `POST /api/transcribe` | Transcribe Hindi, English, or Hinglish crisis voice clips | `gemini-3.5-transcribe` (`GEMINI_TRANSCRIBE_MODEL`) |
| `POST /api/triage` | Multimodal evidence-attributed crisis triage & stateful live updates | `gemini-4-hydrogen` (`GEMINI_TRIAGE_MODEL`) |
| `POST /api/resources` | Live Google Search grounding for nearby NGOs, shelters, and EOCs | `gemini-4-hydrogen` (`GEMINI_SEARCH_MODEL`) |
| `POST /api/tts` | Concise 3–4 sentence English/Hindi WAV spoken safety briefing (`v1beta`) | `gemini-3.8-flash-lite-tts` (`GEMINI_TTS_MODEL`) |

---

## Safety & Anti-Hallucination Boundaries

- **Zero Fabricated Emergency Contacts**: Tier 1 numbers come exclusively from a curated verified India government dataset; Tier 2 web-grounded local search refuses to invent phone numbers and always attaches clickable web source URLs.
- **Fact vs. Inference vs. Rumour Discipline**: Unverified AI inferences and second-hand claims are visually separated from observed facts and paired with on-site verification prompts.
- **Offline-Ready Helpline Fallback**: The full India Helpline Directory and API-failure emergency banner remain usable without AI connectivity.

---

## Local Setup & Running

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (see .env.example)
cp .env.example .env
# Set GEMINI_API_KEY in .env

# 3. Run in development mode (Express + Vite on port 3000)
npm run dev

# 4. Build and run production bundle
npm run build
NODE_ENV=production npm start
```

---

## Testing

LIFEBridge AI includes a fast, offline-safe automated test suite powered by **Vitest** and **Supertest** (all external Gemini API calls are mocked so no API key is required to run tests):

```bash
npm test
```

**Test coverage includes:**
- **Verified India Helpline Matching & Safety Guardrails** (`tests/helplines.test.ts`): Guarantees `112` is always included, validates category and Hindi/English vulnerable-group matching (`1078`, `1070`, `1077`, `108`, `1098`, `1033`, `14567`, `181`, `139`, `1906`), verifies Tier-1 fallback contacts, and confirms AI-fabricated phone numbers cannot bypass the curated official directory.
- **Evidence Attribution, Bilingual Copy & Live Update Merging** (`tests/triage-evidence.test.ts`): Validates `observedFacts`, `inferredRisks`, and `unverifiedClaims` provenance tags (`Photo`, `Voice`, `Text`), full English/Hindi copy parity, live-update timeline delta merging with checklist preservation, and corrupted `localStorage` fallback handling.
- **Dispatch Reports & Low-Signal SMS** (`tests/dispatch.test.ts`): Verifies English, Hindi, and Bilingual (`EN + HI`) dispatch output, 1-tap `sms:` URI encoding, and Google Maps GPS pin formatting.
- **Server API Validation & Mocked Gemini Routes** (`tests/server-api.test.ts`): Tests `/api/triage`, `/api/transcribe`, `/api/resources`, and `/api/tts` for clean `400`/`503` input & missing-key handling, verbatim-phone grounding rules, and sanitized `403`/`429` errors with zero stack-trace or API-key leakage.

