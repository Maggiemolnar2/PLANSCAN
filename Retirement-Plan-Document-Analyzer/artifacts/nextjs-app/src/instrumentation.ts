// Runs once at server startup (Next.js instrumentation hook). Surfaces missing
// recommended environment variables up front instead of failing one feature at
// a time at request time. See .env.example for the full list.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const missing: string[] = [];
  if (!process.env.AI_GATEWAY_API_KEY && !process.env.VERCEL_OIDC_TOKEN) {
    missing.push("AI_GATEWAY_API_KEY — document extraction (Claude via Vercel AI Gateway)");
  }
  if (!process.env.CASSIDY_API_KEY) {
    missing.push("CASSIDY_API_KEY — assistant chat");
  }
  if (!process.env.RESEND_API_KEY) {
    missing.push("RESEND_API_KEY — client-review email");
  }

  if (missing.length > 0) {
    console.warn(
      "[startup] Missing recommended environment variables — the related features " +
        "will return a clear error until these are set:\n" +
        missing.map((m) => `  - ${m}`).join("\n") +
        "\nSee artifacts/nextjs-app/.env.example.",
    );
  }
}
