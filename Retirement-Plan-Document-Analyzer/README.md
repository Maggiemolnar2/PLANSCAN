# Retirement Plan Document Analyzer

Internal OneDigital tool for retirement-plan relationship managers. Upload a
401(k) plan document (PDF or DOCX); Claude extracts plan-design provisions into
structured, reviewable fields mapped to Salesforce field names. Reviewers edit
low-confidence fields, email a branded client review, and (simulated) push the
data to Salesforce. Every action is written to an audit log.

## Repository layout

This is a **pnpm workspace**. The application is **not** at the repo root — it
lives in `artifacts/nextjs-app`.

    .
    ├── artifacts/
    │   ├── nextjs-app/      # ← the application (Next.js 16). All real code lives here.
    │   └── mockup-sandbox/  # Vite design-canvas for UI prototyping — not part of the app
    ├── pnpm-workspace.yaml  # workspace definition (packages: artifacts/*)
    ├── replit.md            # project memory: architecture decisions + agent guardrails
    └── TECH_STACK.md        # detailed stack + architecture reference

## Tech stack

- Next.js 16 (App Router, Turbopack) · React 19 · TypeScript 5.9
- Tailwind CSS v4
- SQLite via `better-sqlite3` (local file persistence)
- Claude via **Vercel AI Gateway** (`@anthropic-ai/sdk` pointed at the gateway) — document extraction
- Cassidy — assistant chat
- Resend — client-review email
- pnpm workspaces; Node.js 24

## Prerequisites

- Node.js 24
- pnpm (via `corepack enable`, or use `npx pnpm`)

## Install

From the repo root:

    npx pnpm install

## Run (development)

From `artifacts/nextjs-app`:

    npx pnpm dev

The dev server binds to `0.0.0.0` on `$PORT` (default `3000`) — open http://localhost:3000.

Equivalently, from the repo root without changing directory:

    npx pnpm --filter @workspace/nextjs-app dev

Other scripts (run from `artifacts/nextjs-app`, or with the same `--filter` prefix):
`build`, `start`, `lint`, `typecheck`.

## Environment variables

Copy `artifacts/nextjs-app/.env.example` to `artifacts/nextjs-app/.env.local`
and fill in values. Never commit real secrets.

| Variable | Required | Description |
|---|---|---|
| `AI_GATEWAY_API_KEY` | Yes (uploads) | Vercel AI Gateway key — document extraction calls Claude through the gateway. On Vercel, `VERCEL_OIDC_TOKEN` is injected automatically instead. |
| `CASSIDY_API_KEY` | Yes (chat) | Cassidy API key for the assistant chat panel. |
| `CASSIDY_ASSISTANT_ID` | Yes (chat) | Cassidy assistant/agent id. |
| `RESEND_API_KEY` | Yes (to send email) | Resend API key for client-review email delivery. |
| `EMAIL_FROM` | Recommended | Verified sender address for outgoing review emails. |
| `APP_PASSWORD` | Optional | Shared-password gate; if unset, the app is open (no login). |
| `SESSION_SECRET` | Optional | Signs the session cookie; falls back to `APP_PASSWORD` if blank. |
| `DATABASE_PATH` | Optional | Override the SQLite file location (default `./data/app.db`). |

The database auto-creates and seeds demo data on first run. Delete
`artifacts/nextjs-app/data/` to reset.
