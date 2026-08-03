// Cassidy AI adapter (server-only).
// Isolates the two Cassidy HTTP calls so the API key never reaches the browser
// and the exact request/response shape lives in one place.
//
//   1. Create thread:  POST /api/assistants/thread/create   { assistant_id }
//   2. Send message:   POST /api/assistants/message/create  { thread_id, message }
//
// Response field names aren't documented publicly, so the extractors below try
// the common shapes. If the assistant reply or thread id ever comes back empty,
// the console.warn logs the response's top-level keys (never the body — it may
// contain plan-sponsor data) so extractThreadId / extractReply can be adjusted.
const BASE_URL = "https://app.cassidyai.com/api/assistants";
const DEFAULT_ASSISTANT_ID = "cmqi4chbg00qspa019a88mxip";

/** Thrown for user-actionable Cassidy problems (missing key, API failure). */
export class CassidyError extends Error {
  // True when the failure is a long-run connection drop: the agent/workflow may
  // still be finishing on Cassidy's side, so the caller can poll the thread for
  // the eventual reply (see getLatestReply).
  canPoll: boolean;
  constructor(message: string, opts?: { canPoll?: boolean }) {
    super(message);
    this.canPoll = opts?.canPoll ?? false;
  }
}

function apiKey(): string {
  const key = process.env.CASSIDY_API_KEY;
  if (!key) {
    throw new CassidyError(
      "CASSIDY_API_KEY is not set. Add it to the environment (see .env.example) to enable the assistant.",
    );
  }
  return key;
}

function assistantId(): string {
  return process.env.CASSIDY_ASSISTANT_ID || DEFAULT_ASSISTANT_ID;
}

async function post(path: string, body: unknown): Promise<unknown> {
  // Resolve the key first so a missing-key error surfaces its own message
  // instead of being masked by the network catch below.
  const key = apiKey();
  const startedAt = Date.now();
  let res: Response;
  let text: string;
  try {
    // No timeout: agent replies can legitimately take minutes (document
    // retrieval + analysis). We wait for the full answer rather than cutting it
    // off, so the user always gets a response.
    res = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: {
        "x-api-key": key,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    text = await res.text();
  } catch (err) {
    // A thrown fetch/body-read is a connection-level failure (not an HTTP error
    // status). After a long run this almost always means Cassidy — or a proxy
    // in front of it — closed the connection on its end; we can't override that.
    const elapsedSec = Math.round((Date.now() - startedAt) / 1000);
    console.warn(
      `[cassidy] request to ${path} failed after ${elapsedSec}s:`,
      err instanceof Error ? err.name : typeof err,
    );
    if (elapsedSec >= 60) {
      throw new CassidyError(
        `Jackie worked for about ${Math.round(elapsedSec / 60)} min, then the assistant ` +
          "service closed the connection before finishing. This happens on very large requests — " +
          "try splitting it into smaller steps (e.g. get the lead score first, then ask for the " +
          "presentation), or switch Jackie to a faster model in Cassidy.",
        { canPoll: true },
      );
    }
    throw new CassidyError("Could not reach the assistant service. Please try again.");
  }

  let json: unknown = undefined;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    json = text;
  }

  if (!res.ok) {
    const message =
      (json && typeof json === "object" && "error" in json
        ? String((json as Record<string, unknown>).error)
        : undefined) ?? `Assistant service returned ${res.status}.`;
    throw new CassidyError(message);
  }
  return json;
}

// Pull a string value out of an object by trying several candidate paths.
function pick(obj: unknown, keys: string[]): string | undefined {
  if (!obj || typeof obj !== "object") return undefined;
  const rec = obj as Record<string, unknown>;
  for (const k of keys) {
    const v = rec[k];
    if (typeof v === "string" && v.trim()) return v;
  }
  return undefined;
}

// Diagnostic that never logs response contents — only the shape (top-level keys
// or the primitive type) so an unmapped Cassidy response can be debugged without
// leaking plan-sponsor data into logs.
function shapeOf(json: unknown): string {
  if (json && typeof json === "object") {
    const keys = Object.keys(json as Record<string, unknown>);
    return keys.length ? `object with keys: ${keys.join(", ")}` : "empty object";
  }
  return `non-object (${typeof json})`;
}

function extractThreadId(json: unknown): string {
  const top = pick(json, ["thread_id", "threadId", "id"]);
  const data = json && typeof json === "object" ? (json as Record<string, unknown>).data : undefined;
  const nested = pick(data, ["thread_id", "threadId", "id"]);
  const thread = json && typeof json === "object" ? (json as Record<string, unknown>).thread : undefined;
  const inThread = pick(thread, ["id", "thread_id"]);
  const id = top ?? nested ?? inThread;
  if (!id) {
    console.warn("[cassidy] Could not find a thread id in the response —", shapeOf(json));
    throw new CassidyError("The assistant did not return a conversation id.");
  }
  return id;
}

function extractReply(json: unknown): string {
  // Direct string fields.
  const direct = pick(json, ["message", "response", "reply", "content", "text", "output", "answer"]);
  if (direct) return direct;

  const rec = json && typeof json === "object" ? (json as Record<string, unknown>) : {};
  // Nested under `data`.
  const nested = pick(rec.data, ["message", "response", "reply", "content", "text", "output", "answer"]);
  if (nested) return nested;

  // `message` / `data` may be an object holding the text.
  const msgObj = pick(rec.message, ["content", "text", "message"]);
  if (msgObj) return msgObj;

  // `messages` array — take the last entry's text.
  const messages = Array.isArray(rec.messages)
    ? rec.messages
    : Array.isArray((rec.data as Record<string, unknown> | undefined)?.messages)
      ? ((rec.data as Record<string, unknown>).messages as unknown[])
      : undefined;
  if (messages && messages.length) {
    const last = messages[messages.length - 1];
    const fromLast = pick(last, ["content", "text", "message"]);
    if (fromLast) return fromLast;
  }

  console.warn("[cassidy] Could not find reply text in the response —", shapeOf(json));
  return "The assistant responded, but the reply couldn't be read. (Response shape needs mapping — check server logs.)";
}

export async function createThread(): Promise<string> {
  const json = await post("/thread/create", { assistant_id: assistantId() });
  return extractThreadId(json);
}

export async function sendMessage(threadId: string, message: string): Promise<string> {
  const json = await post("/message/create", { thread_id: threadId, message });
  return extractReply(json);
}

// GET a thread's messages. Used to recover a reply after a long request drops:
// the agent/workflow may keep running server-side and post its answer to the
// thread even though our message/create connection was closed.
async function get(path: string): Promise<unknown> {
  const key = apiKey();
  let res: Response;
  let text: string;
  try {
    res = await fetch(`${BASE_URL}${path}`, { headers: { "x-api-key": key } });
    text = await res.text();
  } catch {
    throw new CassidyError("Could not reach the assistant service.");
  }
  if (!res.ok) throw new CassidyError(`Assistant service returned ${res.status}.`);
  try {
    return text ? JSON.parse(text) : undefined;
  } catch {
    return text;
  }
}

/**
 * Return the latest ASSISTANT reply in a thread, or null if the last message is
 * still the user's (i.e. the assistant hasn't answered yet). In thread/get, an
 * assistant message carries `contents` as an object; a user message carries a
 * plain string — so an object on the last message means the reply has landed.
 */
export async function getLatestReply(threadId: string): Promise<string | null> {
  const json = await get(`/thread/get?thread_id=${encodeURIComponent(threadId)}`);
  const messages =
    json && typeof json === "object" && Array.isArray((json as Record<string, unknown>).messages)
      ? ((json as Record<string, unknown>).messages as unknown[])
      : [];
  if (!messages.length) return null;
  const last = messages[messages.length - 1];
  const contents =
    last && typeof last === "object" ? (last as Record<string, unknown>).contents : undefined;
  if (contents && typeof contents === "object") {
    return pick(contents, ["content", "content_with_references", "text", "message"]) ?? null;
  }
  return null;
}
