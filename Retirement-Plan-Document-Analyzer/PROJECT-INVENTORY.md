# Plan Document Analyzer — Project Inventory (for engineering handoff)

_Prepared for the AI-engineering intro meeting. Describes what the app is built on, what's in the repo vs. not, what's hardcoded, and what's real vs. placeholder._

## 1. What the app is built on

### Application framework
| Thing | What it is | Where it lives | How it's accessed |
|---|---|---|---|
| Next.js 16 (App Router) + React + TypeScript + Tailwind | The whole app — frontend **and** backend (API routes + server actions). No separate backend. | Repo: `artifacts/nextjs-app/` | It *is* the app |

### Runtime libraries (npm — committed in `package.json` + lockfile, installed at build)
- `@anthropic-ai/sdk` — calls Claude (the extraction engine)
- `better-sqlite3` — local database
- `mammoth` — DOCX → text; `xlsx` — Excel parsing (for chat file uploads)
- `jspdf`, `docx`, `pptxgenjs` — in-browser export to PDF/Word/PowerPoint
- `resend` — email delivery; `zod` — input validation

### External services (accessed at runtime via API keys — keys NOT in repo)
| Service | Used for | Credential | Notes |
|---|---|---|---|
| **Claude via Vercel AI Gateway** | Document field extraction + PDF/image OCR | `AI_GATEWAY_API_KEY` | The core engine. Model `anthropic/claude-opus-4.8`. |
| **Cassidy** | "Jackie" chat assistant **and its knowledge base** | `CASSIDY_API_KEY`, `CASSIDY_ASSISTANT_ID` | ⚠️ The agent **and its knowledge base live in the Cassidy platform, not this repo.** |
| **Resend** | Client-review email (optional) | `RESEND_API_KEY` | Not configured; feature errors cleanly if unused. |
| **Salesforce** | (intended) push extracted fields | — | ⚠️ **Not connected — fully mocked.** No real API calls anywhere. |

### Data / knowledge assets (all **hardcoded in TypeScript**, no external files)
| Asset | What it is | Where | How accessed |
|---|---|---|---|
| `PLAN_FIELD_SCHEMA` | The ~60 plan-design fields to extract + their Salesforce field names, across 8 categories | `src/lib/mockData.ts` | Hardcoded TS constant, imported at runtime. Source noted only as "PRD §6.2". |
| Extraction system prompt | The instructions telling Claude how to read a plan doc and assign confidence | `src/lib/extraction.ts` (`buildSystemPrompt`) | Hardcoded string built at runtime |
| `MOCK_DOCUMENTS` + `DEMO_FIELDS` | 12 fake documents with fully synthetic field values | `src/lib/mockData.ts` | Hardcoded; **seeded into the DB on first run** |
| `CURRENT_USER` | Hardcoded fake user ("Jordan Avery") | `src/lib/mockData.ts` | Hardcoded (no real auth yet) |
| Salesforce mock | Fake `MOCK-…` record IDs + fabricated "previous" values | `src/lib/salesforcePush.ts` | Hardcoded |

### Runtime-generated / local (NOT in repo — gitignored)
- `data/app.db` — the SQLite database (local file)
- `.env.local` — all secrets (documented in `.env.example`)
- **Uploaded documents — not stored at all**; read into memory, sent to Claude, discarded

---

## 2. Is it in the repo?
- ✅ **In repo:** all code, the field schema, the extraction prompt, all sample/mock data, the Salesforce mock, `.env.example` (documents required secrets).
- ❌ **NOT in repo:**
  - **The Jackie/Cassidy knowledge base** — lives in the Cassidy platform. This is the biggest external asset. If Cassidy access is lost, it's gone. **Engineers need Cassidy workspace access + an export of that knowledge base.**
  - **Secrets** — in `.env.local` / host env vars (documented in `.env.example`).
  - **The database + uploaded files** — local/ephemeral.
- **No standalone data files exist** (`/data`, `/knowledge`, `.json`, `.csv`) — everything is inside `.ts` source.

---

## 3. Code vs. data separation (flag for engineers)
Everything a production system would treat as *data/config* is currently **baked into TypeScript source**: the field schema, the Salesforce mapping, the extraction prompt, and all sample data. There is **no external config, no definitions database, no knowledge store.** Engineers will likely want to externalize:
- Field schema + Salesforce mapping → config or driven off the real Salesforce schema
- Extraction prompt → a versioned prompt/config file
- Sample data → removed, or moved to a seed script that's clearly separate from app logic

---

## 4. Versioning & source-tracing of reference data
- The field schema cites **"PRD §6.2"** in a code comment — no link, version, or last-verified date.
- ⚠️ **The Salesforce field API names are unvalidated and inconsistent.** They mix `_c`, `__c`, and `_C` suffixes (e.g. `document_provider_c`, `auto_enroll_starting__c`, `auto_enroll_C`). Real Salesforce custom fields **always end in `__c`**, so this mapping is a draft transcribed from a doc, **not reconciled against the actual Salesforce org.** Must be verified before any real push.
- There is **no separate compliance knowledge base in the repo** with authoritative source URLs. Extraction relies on Claude + the hardcoded prompt + the schema. Any source-tracked regulatory knowledge (like the Jackie KB) lives in **Cassidy**, not here — export it.
- Regulatory references baked into sample values (e.g. SECURE 2.0, `$7,000` force-out) are hardcoded snapshots with no refresh mechanism.

---

## 5. Real vs. placeholder
- **Placeholder / synthetic (NOT real):** all 12 mock documents; all sample field *values* (fake EIN `55-0100100`, phone `555-0100`, "Sample…" everything); the fake user; **all Salesforce push results** (mock IDs, nothing is actually written); the seeded audit log.
- **Real:** the extraction pipeline itself — upload a real document and Claude genuinely reads it and returns real extracted values. The field labels/categories are the real intended schema.
- ⚠️ **Demo caveat:** the populated dashboard, library, and audit screens are **entirely synthetic seed data** — they look real but aren't. Extraction accuracy has **not been validated against ground truth at scale**; the confidence levels shown are the model's own self-assessment, not verified correctness.

---

## 6. Size, format & scale
- **Reference data:** tiny — ~60 field definitions + one prompt (a few KB of text). Trivial to externalize.
- **Documents:** PDF / DOCX, app cap **50 MB/file**, processed **one at a time**. Raw files are **not retained** — only extracted fields + metadata persist.
- **Current DB:** trivial (12 seed docs).
- **Production scale (needs a business input):** How many plan documents total, and expected growth? OneDigital's book of retirement-plan clients × (adoption agreements, restatements, SPDs) is potentially **thousands of documents, growing continuously.** The current single-file, in-memory, no-document-storage design is a prototype. Production for Snowflake/Salesforce scale would need: durable document storage, a real database, batch/queue processing, and the real Salesforce integration (see §1).

---

## Top things to say out loud in the meeting
1. **Salesforce is 100% mocked**, and the field mapping is an unvalidated draft (`_c` vs `__c`) — real integration is net-new work.
2. **The Jackie knowledge base lives in Cassidy, not the repo** — needs access + export, or it's a single point of failure.
3. **All reference data + prompts are hardcoded in TypeScript** — engineers will want to externalize.
4. **Everything populating the demo is synthetic seed data**; extraction accuracy is unproven at scale.
5. **Uploaded documents aren't stored**, and the app handles one at a time — a gap for any "thousands of documents" ambition.
