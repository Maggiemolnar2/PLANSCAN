# Technical Stack Overview — Retirement Plan Document Analyzer

> How this project is built, where things live, and how to slot new use cases in without breaking the architecture. Built on the OneDigital AI Builder (Next.js 16) template; it now runs locally via pnpm workspaces with no Replit dependency.

This app is intentionally **Next.js-only**. There is no separate backend, no API gateway, no shared client codegen. Everything — UI, API endpoints, mutations, middleware — lives inside one Next.js application, with SQLite persistence via `better-sqlite3`.

---

## 1. Runtime & Tooling

| Layer | Choice | Version | Notes |
|---|---|---|---|
| Runtime | Node.js | 24 | Required by Next.js 16 + React 19 |
| Package manager | pnpm (workspaces) | — | Enforced via `preinstall` script; npm/yarn are blocked |
| Language | TypeScript | 5.9 (strict) | `tsconfig.base.json` at root, per-app `tsconfig.json` extends it conceptually |
| Monorepo layout | pnpm workspaces | — | `packages: [artifacts/*]` |
| Supply-chain guard | `minimumReleaseAge: 1440` | — | New npm versions must be ≥24h old before install |

---

## 2. Application Framework

| Layer | Choice | Version | Purpose |
|---|---|---|---|
| Web framework | **Next.js** (App Router) | 16 | Pages, routing, SSR, API, middleware — all in one |
| Bundler | **Turbopack** | bundled with Next 16 | Used for both `dev` and `build` |
| UI library | **React** | 19.1 | Server Components by default; opt-in `"use client"` |
| Styling | **Tailwind CSS** | v4 (`@tailwindcss/postcss`) | Configured in `globals.css` via `@import "tailwindcss"` and `@theme inline` |
| Validation | **Zod** | 3.x | Installed and available; route handlers currently hand-roll input checks (Zod not yet wired in) |
| AI SDK | `@anthropic-ai/sdk` | 0.95 | Core — document extraction (`extraction.ts`) via **Vercel AI Gateway** (`baseURL ai-gateway.vercel.sh`, model `anthropic/claude-opus-4.8`). Assistant chat uses the Cassidy API (`src/lib/cassidy.ts`), not this SDK. |
| Database | `better-sqlite3` | 12.x | Local SQLite file persistence (`src/lib/db.ts`); native build allowed via `onlyBuiltDependencies` |
| Document parsing | `mammoth` | 1.x | DOCX → plain text before extraction |
| Email | `resend` | 6.x | Client-review email delivery (`src/lib/email.ts`) |
| Linting | ESLint flat config | 9 | `@next/eslint-plugin-next` + `typescript-eslint` |
| Formatting | Prettier | 3 | Root devDependency |

### Why Next.js owns everything
- HTTP endpoints → **Route Handlers** (`src/app/api/<route>/route.ts`)
- Form/data mutations → **Server Actions** (`"use server"`)
- Data fetching → **Server Components** (default in App Router)
- Pre-request logic (redirects, header rewrites, A/B, geo) → **Next.js Proxy** (`src/proxy.ts` — formerly Middleware)

---

## 3. Project Structure

```
workspace/
├── package.json              # Root scripts (build, typecheck)
├── pnpm-workspace.yaml       # Workspace globs, catalog, native-build + supply-chain settings
├── tsconfig.base.json        # Strict TS settings shared by all artifacts
├── README.md                 # Repo overview + how to run
├── replit.md                 # Project memory: architecture decisions + agent guardrails
├── TECH_STACK.md             # This file
├── custom_instruction/
│   └── instructions.md       # Agent rules loaded on every fork
└── artifacts/
    ├── nextjs-app/           # ← The product (Retirement Plan Document Analyzer)
    │   ├── next.config.ts            # serverExternalPackages (better-sqlite3); legacy allowedDevOrigins
    │   ├── postcss.config.mjs        # Tailwind v4 plugin
    │   ├── eslint.config.mjs         # Flat config: typescript-eslint + @next/next
    │   ├── tsconfig.json             # Next plugin + @/* alias
    │   ├── .env.example              # Documented env vars (no real values)
    │   ├── data/                     # SQLite file (gitignored)
    │   └── src/
    │       ├── proxy.ts              # Pre-request auth gate (Next.js Proxy)
    │       ├── app/
    │       │   ├── layout.tsx        # Root layout, metadata
    │       │   ├── page.tsx          # Dashboard (/)
    │       │   ├── documents/        # Document detail, review, push pages
    │       │   ├── audit/            # Audit-log page
    │       │   ├── login/            # Login page
    │       │   ├── globals.css       # Tailwind + print styles
    │       │   └── api/
    │       │       ├── extract/route.ts   # POST /api/extract (upload + AI extraction)
    │       │       ├── chat/route.ts      # POST /api/chat (assistant)
    │       │       ├── login/route.ts     # POST /api/login
    │       │       └── logout/route.ts    # POST /api/logout
    │       ├── components/           # React components (client + server)
    │       └── lib/                  # db, extraction, email, auth, actions, cassidy, mockData
    └── mockup-sandbox/       # Vite-only design canvas — NOT a second app
```

### Path aliases
- `@/*` → `artifacts/nextjs-app/src/*`

---

## 4. The "Middleware" Layer (Next.js Proxy)

In Next.js 16, **Middleware was renamed to Proxy**. The file is `src/proxy.ts` and exports:

```ts
export function proxy(request: NextRequest) { ... }
export const config = { matcher: "/some/:path*" };
```

This is the single hook for cross-cutting request logic. Use it for:

| Use case | Pattern |
|---|---|
| Redirects | `NextResponse.redirect(new URL("/", request.url))` |
| Path rewrites | `NextResponse.rewrite(new URL("/ca", request.url))` |
| Add response headers | `const r = NextResponse.next(); r.headers.set(...)` |
| Read cookies / query | `request.cookies.get("theme")`, `request.nextUrl.searchParams` |
| Geo / locale routing | inspect `x-vercel-ip-country` or similar header |
| Auth gate | check session cookie, redirect to `/login` if missing |

The matcher restricts which paths run through the proxy — keep it narrow for performance.

---

## 5. Backend Patterns (all inside Next.js)

### 5a. Route Handlers — for HTTP-style endpoints
**Location:** `src/app/api/<name>/route.ts`
**Conventions seen in this template:**
- `export const runtime = "nodejs"` — pin to Node runtime (vs Edge)
- `export const dynamic = "force-dynamic"` — disable caching for live data
- Validate request bodies and return `400` on bad JSON or invalid input (use `422` for schema violations if you wire in Zod)
- Return `NextResponse.json(...)` always

### 5b. Server Actions — for form submissions / mutations
**Location:** `src/app/actions/<name>.ts` with top-level `"use server"`
- Signature: `(prevState, formData) => Promise<State>`
- Pair with `useActionState` on the client
- Validate input with Zod, return a typed state object (`{ ok, message }`)

### 5c. Server Components — for data fetching
- Default for any file under `src/app/` without `"use client"`
- `fetch()`, DB queries, integration calls all happen server-side
- No need to build an internal API just to feed your own UI — call the data source directly from the component

### 5d. Client Components — for interactivity only
- Mark with `"use client"` at the top of the file
- Use for hooks (`useState`, `useActionState`, etc.)

---

## 6. Styling System

- **Tailwind v4** via `@tailwindcss/postcss` (no `tailwind.config.ts` — config lives in CSS)
- `globals.css` defines:
  - `:root` CSS variables for `--background` / `--foreground`
  - `@theme inline` block to expose those as Tailwind tokens (`bg-background`, `text-foreground`)
  - `@media (prefers-color-scheme: dark)` for automatic dark mode
- Use utility classes directly in JSX

---

## 7. Environment & Secrets

Copy `artifacts/nextjs-app/.env.example` to `.env.local` and fill in values. Never commit real secrets.

- `ANTHROPIC_API_KEY` — Claude API key for document extraction and the assistant chat (required for uploads/chat)
- `RESEND_API_KEY` — Resend API key for client-review email (required to send email)
- `EMAIL_FROM` — verified sender address for outgoing review emails
- `APP_PASSWORD` — optional shared-password gate; when unset, the app is open
- `SESSION_SECRET` — signs the session cookie; falls back to `APP_PASSWORD` if blank
- `DATABASE_PATH` — optional override for the SQLite file (default `./data/app.db`)
- `process.env.PORT` — dev server binds to this (default 3000)

---

## 8. Scripts

### Root
| Script | Purpose |
|---|---|
| `pnpm run typecheck` | Typecheck every artifact that has the script |
| `pnpm run build` | Typecheck + build the Next.js app |

### `@workspace/nextjs-app`
| Script | Purpose |
|---|---|
| `pnpm --filter @workspace/nextjs-app run dev` | Next dev (Turbopack, `0.0.0.0`, `$PORT`) |
| `pnpm --filter @workspace/nextjs-app run build` | Production build (Turbopack) |
| `pnpm --filter @workspace/nextjs-app run start` | Run the production build |
| `pnpm --filter @workspace/nextjs-app run typecheck` | `tsc --noEmit` |
| `pnpm --filter @workspace/nextjs-app run lint` | ESLint |

---

## 9. Architecture Rules (locked-in decisions)

These constraints exist so forks of the template stay consistent. Break them only with explicit user approval.

1. **Next.js owns the entire request lifecycle.** No Express, Fastify, Hono, or sidecar HTTP server.
2. **No separate backend artifact.** A previous `api-server` was deliberately removed.
3. **No OpenAPI / Orval / openapi-typescript** for calling your *own* routes — call them directly from Server Components / Actions / `fetch`.
4. **Database access lives inside Next.js** (Server Components, Route Handlers, Server Actions) — use `pg`, `postgres-js`, Drizzle, or Prisma directly.
5. **Auth, uploads, AI calls** all flow through Next.js — no sidecars.
6. **`mockup-sandbox/` is not a product app** — it's a Vite design canvas for prototyping UI before graduating components into `nextjs-app`.
7. **Don't disable `minimumReleaseAge: 1440`** in `pnpm-workspace.yaml` (npm supply-chain guard).

---

## 10. Slotting New Use Cases Into a Remix

Use this matrix when adapting the template for a new product:

| You need… | Add it as… | Where |
|---|---|---|
| A new page | Server Component | `src/app/<route>/page.tsx` |
| A new HTTP endpoint | Route Handler | `src/app/api/<name>/route.ts` |
| A form submission / mutation | Server Action | `src/app/actions/<name>.ts` |
| Auth gate / redirect / header rewrite | Proxy handler | extend `src/proxy.ts` + matcher |
| A database | SQLite via `better-sqlite3` (already wired) | `src/lib/db.ts`, called from Route Handlers / Actions |
| Auth | Shared-password gate (current) or any OIDC provider | `src/proxy.ts` + `/api/login` |
| A third-party API | Direct SDK | Inside Server Components / Route Handlers |
| AI / LLM call | `@anthropic-ai/sdk` (already installed) or other SDK | Route Handler or Server Action |
| File upload | Route Handler reading `request.formData()` | `src/app/api/upload/route.ts` |
| A shared UI component | React component | `src/components/<Name>.tsx` (create the dir) |
| Background job / cron | External scheduler hitting a Route Handler | Endpoint in `src/app/api/jobs/<name>/route.ts` |
| Mobile app | New Expo artifact (separate product) | Don't bolt onto this template |

---

## 11. Known Gotchas

- **Turbopack cache corruption.** After significant edits the page can go blank. Fix: stop the workflow, `rm -rf artifacts/nextjs-app/.next`, restart.
- **Local dev.** Run from `artifacts/nextjs-app` with `npx pnpm dev`; the server binds `0.0.0.0` on `$PORT` (default 3000). The `allowedDevOrigins` entries in `next.config.ts` are legacy Replit-preview origins — harmless locally, safe to trim.
- **Catalog dependencies.** Versions for shared deps (`react`, `react-dom`, `zod`, etc.) live in `pnpm-workspace.yaml` under `catalog:`. Use `"react": "catalog:"` in `package.json`.
- **`eslint.config.mjs` is flat config** (ESLint 9), not legacy `.eslintrc`.

---

## 12. Quick "Does This Belong Here?" Checklist

Before adding a new dependency or service to a remix, ask:

- [ ] Is this solving a problem Next.js can't already solve? (Usually no.)
- [ ] Does this require a separate process? (If yes, reconsider — can it be a Route Handler?)
- [ ] Am I about to add a second HTTP framework? (Stop.)
- [ ] Am I generating an API client to call my own backend? (Stop — call directly.)
- [ ] Did I check Replit Integrations before asking the user for an API key? (Required.)

If you can answer "yes" to the first and "no" to the rest, you're aligned with the template.
