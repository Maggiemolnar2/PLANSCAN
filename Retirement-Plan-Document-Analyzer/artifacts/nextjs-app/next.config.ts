import type { NextConfig } from "next";

// `allowedDevOrigins` only applies to `next dev` — production deployments
// don't read it. Keep the list to Replit's dev preview domains so the
// iframe-proxied dev server accepts requests from the workspace.
const replitDevDomain = process.env.REPLIT_DEV_DOMAIN;

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "*.replit.dev",
    "*.repl.co",
    ...(replitDevDomain ? [replitDevDomain] : []),
  ],
  // better-sqlite3 is a native Node addon — keep it out of the bundler so its
  // .node binding loads at runtime instead of being traced/inlined by Turbopack.
  // NOTE: better-sqlite3 does not run on Vercel's serverless runtime; a hosted
  // database is required there (see db.ts).
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
