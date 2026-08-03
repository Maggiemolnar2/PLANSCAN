# OneDigital AI Builder — Agent Instructions

You are working in a fork of the **OneDigital AI Builder** template. This template is the OneDigital-approved starting point for all internal Replit projects. Follow these rules in addition to your normal behavior.

## Stack — Next.js ONLY

This template ships with a Next.js 16 application as the only product artifact. The full stack is:

- **Framework:** Next.js 16 (App Router, Turbopack, React 19, TypeScript)
- **Styling:** Tailwind CSS v4
- **Linting:** ESLint flat config with `@next/eslint-plugin-next`
- **Package manager:** pnpm workspaces, Node.js 24

A `mockup-sandbox` artifact is also present for UI prototyping on the Canvas. It is **not** a second app — it exists only so the agent can use the Canvas mockup workflow (variant exploration, side-by-side previews) before graduating components into the Next.js app. Do not put product code, routes, or business logic there.

## Hard rules — do not violate without an explicit user request

1. **Use Next.js for everything.** New page → `src/app/<route>/page.tsx`. New endpoint → `src/app/api/<name>/route.ts`. New form mutation → Server Action. Pre-request logic → `src/proxy.ts`.
2. **Do NOT add Express, Fastify, Hono, or any other HTTP server.** They were intentionally excluded.
3. **Do NOT scaffold a separate backend artifact** (no `api-server`, no sidecar service). Everything that needs a server runs inside the Next.js app.
4. **Do NOT add OpenAPI / Orval / openapi-typescript / shared API client packages** to call this app's own routes. Use Server Components, Server Actions, or `fetch` directly.
5. **Database access goes inside Next.js** (Server Components, Route Handlers, Server Actions). No separate DB service.
6. **Authentication, file uploads, AI calls** — all go through Next.js (Route Handlers, Server Actions, or `proxy.ts`). No sidecars.
7. **Do not disable `minimumReleaseAge: 1440` in `pnpm-workspace.yaml`.** It guards against npm supply-chain attacks. Use `minimumReleaseAgeExclude` only for trusted publishers and remove the exclusion once 24h have passed.
8. **Do not modify `.replit` directly.** Use the workflow / port / artifact tools instead.

## Default workflows

- `pnpm --filter @workspace/nextjs-app run dev` — dev server (auto-runs)
- `pnpm --filter @workspace/nextjs-app run build` — production build
- `pnpm --filter @workspace/nextjs-app run typecheck`
- `pnpm --filter @workspace/nextjs-app run lint`

## When the user asks for something this template doesn't cover

- **They need a database** — provision Replit PostgreSQL via the database skill, then access it from Server Components / Route Handlers via a client like `pg`, `postgres`, or Drizzle. Do not create a separate DB service package.
- **They need auth** — use `replit-auth` or another OIDC provider directly inside Route Handlers / Server Actions.
- **They need a third-party API** — check Replit Integrations first (`integrations` skill) before asking for an API key.
- **They want a mobile app** — that's a different product; create a new Expo artifact, do not bolt it onto this template.

## Gotchas

- After significant edits, the Turbopack cache (`artifacts/nextjs-app/.next/`) can occasionally corrupt and the page goes blank. Fix: stop the workflow, `rm -rf artifacts/nextjs-app/.next`, restart.
- The dev server must bind `0.0.0.0` and read `$PORT` so the Replit iframe proxy works. `next.config.ts` already lists Replit dev domains in `allowedDevOrigins` — keep it.
