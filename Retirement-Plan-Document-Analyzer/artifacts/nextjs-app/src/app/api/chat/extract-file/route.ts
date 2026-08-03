// POST /api/chat/extract-file — accept an uploaded file (multipart) and return
// its extracted text, so the chat panel can splice it into a message to Jackie.
// Cassidy has no file input, so this is how "attach a document" is supported.
import { NextResponse } from "next/server";
import { extractFileText, FileTextError } from "@/lib/fileText";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// PDFs/images are transcribed by Claude, which can take a bit; give it room.
export const maxDuration = 120;

const MAX_BYTES = 25 * 1024 * 1024;

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  if (!form) {
    return NextResponse.json({ error: "Expected a file upload." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file provided." }, { status: 400 });
  }
  if (file.size === 0) {
    return NextResponse.json({ error: "That file is empty." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: `That file is ${(file.size / (1024 * 1024)).toFixed(1)} MB; the limit is 25 MB.` },
      { status: 400 },
    );
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await extractFileText(buffer, file.name, file.type);
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof FileTextError ? err.message : "Could not read that file.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
