// GET /api/chat/poll?threadId=... — check whether Jackie's reply has landed in
// the thread yet. Used to recover a result after a long request drops the
// connection: the agent/workflow can keep running on Cassidy and post its answer
// (including any generated file link) to the thread afterward.
import { NextResponse } from "next/server";
import { getLatestReply, CassidyError } from "@/lib/cassidy";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const threadId = new URL(req.url).searchParams.get("threadId");
  if (!threadId) {
    return NextResponse.json({ error: "threadId is required." }, { status: 400 });
  }
  try {
    const reply = await getLatestReply(threadId);
    return NextResponse.json(reply ? { reply } : { pending: true });
  } catch (err) {
    const msg = err instanceof CassidyError ? err.message : "Could not check for a reply.";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}
