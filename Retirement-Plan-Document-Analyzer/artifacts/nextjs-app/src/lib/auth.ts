// Shared constants + Node-side signing for the simple password gate.
// The session cookie is `<base64url(payload)>.<hmacHex>` where payload carries
// an expiry. The proxy (edge runtime) verifies the same format with Web Crypto.
import crypto from "node:crypto";

export const SESSION_COOKIE = "pda_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

/** HMAC key: an explicit SESSION_SECRET, or fall back to APP_PASSWORD. */
export function sessionSecret(): string {
  return process.env.SESSION_SECRET || process.env.APP_PASSWORD || "";
}

/** Create a signed session cookie value valid for the TTL. */
export function signSession(): string {
  const payload = JSON.stringify({ exp: Date.now() + SESSION_TTL_MS });
  const b64 = Buffer.from(payload).toString("base64url");
  const sig = crypto.createHmac("sha256", sessionSecret()).update(b64).digest("hex");
  return `${b64}.${sig}`;
}

export const SESSION_MAX_AGE = Math.floor(SESSION_TTL_MS / 1000);
