// POST /api/chat — send a message to the Cassidy assistant.
// Body: { threadId?: string, message: string }
// Returns: { threadId, reply } or { error }.
import { NextResponse } from "next/server";
import { z } from "zod";
import { createThread, sendMessage, CassidyError } from "@/lib/cassidy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Give agent replies (doc retrieval + analysis) as much room as the platform
// allows so a slow answer still comes back rather than being cut off. Locally
// (next dev) there's no limit at all. Note: on a deployed host this is still
// bounded by the platform's own hard cap — see production note in the chat.
export const maxDuration = 300;

const ChatSchema = z.object({
  // Client sends `threadId: null` on the first message, then a string after.
  threadId: z.string().min(1).nullish(),
  // Larger cap so an attached document's extracted text (spliced in by the
  // chat panel) fits alongside the user's own message.
  message: z.string().trim().min(1, "Message is required.").max(40_000),
});

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = ChatSchema.safeParse(json);
  if (!parsed.success) {
    const msg = parsed.error.issues[0]?.message ?? "Invalid request.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  const { threadId: incomingThreadId, message } = parsed.data;

  // Resolve the thread first so we can hand its id back even if the message call
  // later drops — the client needs it to poll for a late-arriving reply.
  let threadId: string;
  try {
    threadId = incomingThreadId ?? (await createThread());
  } catch (err) {
    const msg =
      err instanceof CassidyError
        ? err.message
        : "The assistant is unavailable right now. Please try again.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }

  try {
    const reply = await sendMessage(threadId, message);
    return NextResponse.json({ threadId, reply });
  } catch (err) {
    const canPoll = err instanceof CassidyError && err.canPoll;
    const msg =
      err instanceof CassidyError
        ? err.message
        : "The assistant is unavailable right now. Please try again.";
    // Include threadId + canPoll so the client can poll the thread for the
    // result the workflow may still be finishing on Cassidy's side.
    return NextResponse.json({ threadId, error: msg, canPoll }, { status: 502 });
  }
}
