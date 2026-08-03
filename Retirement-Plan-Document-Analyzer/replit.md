# OneDigital AI Builder — Retirement Plan Document Analyzer

The Retirement Plan Document Analyzer, built on the OneDigital AI Builder (Next.js 16) enterprise template. **This project uses Next.js for everything — frontend and backend.** It runs locally via pnpm workspaces (`npx pnpm install` at the repo root, `npx pnpm dev` from `artifacts/nextjs-app`) and no longer depends on Replit.

> Agent instructions for this template live in `custom_instruction/instructions.md` and are loaded automatically on every fork.

## Stack — Next.js ONLY

- **Framework:** Next.js 16 (App Router, Turbopack, React 19)
- **Language:** TypeScript 5.9
- **Styling:** Tailwind CSS v4 (`@tailwindcss/postcss`)
- **Linting:** ESLint with `eslint-config-next`
- **Package manager:** pnpm workspaces, Node.js 24

There is **no separate backend service**. All server-side logic lives inside the Next.js app:

- HTTP endpoints → `src/app/api/<route>/route.ts` (Route Handlers)
- Server-side data mutations → Server Actions (`"use server"`)
- Server-side data fetching → Server Components (default in App Router)
- Pre-request logic (redirects, header rewrites) → `src/proxy.ts` (Next.js 16 Proxy, formerly Middleware)

## Run & Operate

- `pnpm --filter @workspace/nextjs-app run dev` — run the Next.js dev server
- `pnpm --filter @workspace/nextjs-app run build` — production build
- `pnpm --filter @workspace/nextjs-app run start` — run the production build
- `pnpm --filter @workspace/nextjs-app run typecheck` — typecheck this app
- `pnpm --filter @workspace/nextjs-app run lint` — ESLint
- `pnpm run typecheck` — typecheck across all packages
- `pnpm run build` — typecheck + build all packages

## Where things live

- `artifacts/nextjs-app/` — the Next.js application (the only app artifact)
  - `src/app/` — App Router pages, layouts, and route handlers
  - `src/proxy.ts` — Next.js Proxy (redirects/rewrites/header logic)
  - `next.config.ts` — Next.js config (`serverExternalPackages` for better-sqlite3; `allowedDevOrigins` are legacy Replit-preview origins, harmless locally)
  - `postcss.config.mjs` — Tailwind v4 via `@tailwindcss/postcss`
- `artifacts/mockup-sandbox/` — design canvas sandbox (kept for UI prototyping; not part of the Next.js app)

## Architecture decisions

- **Next.js owns the entire request lifecycle.** Do NOT introduce Express, Fastify, Hono, or any other HTTP framework. Add new endpoints as Route Handlers under `src/app/api/`.
- **No separate API package.** Types and validation live next to the code that uses them, inside `artifacts/nextjs-app/`. Do not generate a separate OpenAPI/Orval client just to call your own backend — call your own routes directly from Server Components, Server Actions, or with `fetch`.
- **Replit proxy compatibility:** the dev server binds to `0.0.0.0` and reads `$PORT`; `next.config.ts` lists Replit dev domains in `allowedDevOrigins` so the iframe preview loads.

## Agent rules (read this before changing the stack)

When working in this project:

1. **Use Next.js for new functionality.** New page → `src/app/<route>/page.tsx`. New backend endpoint → `src/app/api/<name>/route.ts`. New form mutation → Server Action.
2. **Do NOT add Express or any other HTTP server.** It was intentionally removed from this project. If you think you need one, you don't — use a Route Handler or Server Action.
3. **Do NOT scaffold a separate backend artifact.** The `api-server` artifact that used to exist has been removed on purpose.
4. **Do NOT add OpenAPI / codegen / shared API client packages** (Orval, openapi-typescript, etc.) to call this app's own routes. Call them directly.
5. **Database access is fine** — use a Postgres client, Drizzle, Prisma, or similar **directly inside Server Components / Route Handlers / Server Actions**. Don't put it behind a separate API server.
6. **Authentication, file upload, AI calls, etc.** — all go through Next.js (Route Handlers, Server Actions, or middleware via `proxy.ts`). No sidecar services.
7. **Mockup sandbox is separate.** `artifacts/mockup-sandbox/` is a Vite-based design canvas — it is NOT a second app. Do not move Next.js code into it.

## User preferences

- **Stack lock:** Next.js only. No Express, no separate backend services, no shared `lib/*` API codegen packages. (Asked explicitly on 2026-05-12.)

## Backend features (added 2026-07-07)

The app is no longer a pure front-end prototype. Server-side capabilities live inside Next.js per the stack lock:

- **Persistence:** SQLite via `better-sqlite3` (`src/lib/db.ts`). DB file at `artifacts/nextjs-app/data/app.db` (gitignored); seeded from `mockData` on first run. Delete the file to reset. `better-sqlite3` is in `serverExternalPackages` and its `onlyBuiltDependencies` entry in `pnpm-workspace.yaml` allows its native build.
- **AI extraction engine:** `src/lib/extraction.ts` calls Claude **through Vercel AI Gateway** (`baseURL https://ai-gateway.vercel.sh`, model `anthropic/claude-opus-4.8`) with the uploaded PDF (base64 document block) or DOCX (converted to text via `mammoth`), using structured outputs to return the plan-field schema (`PLAN_FIELD_SCHEMA` in `mockData.ts`). Auth via `AI_GATEWAY_API_KEY` (or `VERCEL_OIDC_TOKEN` on Vercel). Driven by `POST /api/extract`.
- **Email delivery:** `src/lib/email.ts` sends the branded client review as HTML via Resend (server action `sendReviewEmail`).
- **PDF export:** browser print (`window.print()` + `@media print` in `globals.css`); the review page's `.print-document` prints alone.
- **Login gate:** `src/proxy.ts` enforces a shared-password session (set `APP_PASSWORD`); `src/lib/auth.ts` + `/api/login` + `/api/logout`. Disabled automatically when `APP_PASSWORD` is unset.
- **Assistant chat (Cassidy):** app-wide floating panel (`src/components/ChatPanel.tsx`, mounted in `AppShell`) → `POST /api/chat` → `src/lib/cassidy.ts` adapter. Cassidy calls: `POST /api/assistants/thread/create` ({assistant_id}) then `POST /api/assistants/message/create` ({thread_id, message}), auth via `x-api-key`. Thread state lives server-side in Cassidy, so chat is serverless-safe. Requires `CASSIDY_API_KEY` + `CASSIDY_ASSISTANT_ID`. (Document extraction is separate and stays on Claude — see the extraction bullet.)
- **Still simulated:** Salesforce push (`SalesforcePush.tsx`) — pending IT-provided OAuth credentials.

**Environment variables:** see `artifacts/nextjs-app/.env.example` — `AI_GATEWAY_API_KEY` (extraction — Claude via Vercel AI Gateway; or `VERCEL_OIDC_TOKEN` on Vercel), `CASSIDY_API_KEY` + `CASSIDY_ASSISTANT_ID` (assistant chat), `RESEND_API_KEY` + `EMAIL_FROM` (email), `APP_PASSWORD` + `SESSION_SECRET` (optional login gate), `DATABASE_PATH` (optional SQLite path).

## Gotchas

- After significant edits, the Turbopack cache (`artifacts/nextjs-app/.next/`) can occasionally get into a corrupted state and the page goes blank. Fix: stop the workflow, `rm -rf artifacts/nextjs-app/.next`, restart.
- The `pnpm-workspace.yaml` enforces `minimumReleaseAge: 1440` for npm supply-chain safety. Do not disable it. Use `minimumReleaseAgeExclude` only for trusted publishers and remove the exclusion once 24h have passed.

## Pointers

- See the `pnpm-workspace` skill for workspace structure and TypeScript setup.
