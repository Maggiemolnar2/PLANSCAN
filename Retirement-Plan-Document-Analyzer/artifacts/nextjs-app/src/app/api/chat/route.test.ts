import { describe, it, expect } from "vitest";
import { POST } from "./route";

function post(body: unknown, opts: { raw?: boolean } = {}) {
  return new Request("http://localhost/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: opts.raw ? (body as string) : JSON.stringify(body),
  });
}

// These cover the input-validation branches, which return before any Anthropic
// call — so they run without network or an API key. The wrong-type case is the
// regression guard for the crash that previously returned a 500.
describe("POST /api/chat — input validation", () => {
  it("returns 400 on invalid JSON", async () => {
    const res = await POST(post("{ not json", { raw: true }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when message is missing", async () => {
    const res = await POST(post({}));
    expect(res.status).toBe(400);
  });

  it("returns 400 when message is the wrong type (regression: must not 500)", async () => {
    const res = await POST(post({ message: 123 }));
    expect(res.status).toBe(400);
  });

  it("returns 400 when message is empty/whitespace", async () => {
    const res = await POST(post({ message: "   " }));
    expect(res.status).toBe(400);
  });
});
