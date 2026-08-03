// Next.js 16 Proxy (formerly Middleware): a simple password gate.
//
// If APP_PASSWORD is set, every non-public route requires a valid signed
// session cookie (set by /api/login). If APP_PASSWORD is NOT set, the gate is
// disabled so the app stays usable until you configure it. The cookie format
// mirrors src/lib/auth.ts; here it's verified with Web Crypto (edge runtime).
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE = "pda_session";

function secret(): string {
  return process.env.SESSION_SECRET || process.env.APP_PASSWORD || "";
}

async function hmacHex(message: string, key: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", cryptoKey, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function isValidSession(cookie: string | undefined): Promise<boolean> {
  if (!cookie) return false;
  const [b64, sig] = cookie.split(".");
  if (!b64 || !sig) return false;
  const expected = await hmacHex(b64, secret());
  if (!timingSafeEqual(sig, expected)) return false;
  try {
    const payload = JSON.parse(
      atob(b64.replace(/-/g, "+").replace(/_/g, "/")),
    ) as { exp?: number };
    return typeof payload.exp === "number" && payload.exp > Date.now();
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  // Gate disabled until a password is configured — keeps the app usable.
  if (!process.env.APP_PASSWORD) return NextResponse.next();

  const { pathname } = request.nextUrl;

  // Public paths: the login screen and its auth endpoints.
  if (
    pathname === "/login" ||
    pathname === "/api/login" ||
    pathname === "/api/logout"
  ) {
    return NextResponse.next();
  }

  const valid = await isValidSession(request.cookies.get(SESSION_COOKIE)?.value);
  if (valid) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  return NextResponse.redirect(url);
}

// Run on everything except Next internals and static brand assets.
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icon.svg|opengraph.jpg|brand/).*)",
  ],
};
