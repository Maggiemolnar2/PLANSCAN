// POST /api/extract — real upload + AI extraction pipeline.
// Accepts a multipart form with `file` (PDF/DOCX) and optional `clientName`,
// persists the document, runs Claude extraction, and writes the results +
// audit entries to the database. Returns the new document id.
import { NextResponse } from "next/server";
import { createDocument, updateDocument, appendAudit } from "@/lib/db";
import { extractPlanFields, needsReview, ExtractionError } from "@/lib/extraction";
import { baseEffectiveDate } from "@/lib/amendments";
import { CURRENT_USER } from "@/lib/mockData";
import type { PlanSource } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Extraction of a long document can take a while; give it headroom.
export const maxDuration = 300;

const MAX_SIZE_BYTES = 50 * 1024 * 1024;

function detectType(fileName: string, mime: string): "pdf" | "docx" | null {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf") || mime === "application/pdf") return "pdf";
  if (
    lower.endsWith(".docx") ||
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }
  return null;
}

function clientNameFromFile(fileName: string): string {
  return (
    fileName
      .replace(/\.(pdf|docx)$/i, "")
      .replace(/[_-]+/g, " ")
      .trim() || "Untitled Plan"
  );
}

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected a multipart form upload." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file was provided." }, { status: 400 });
  }

  const fileType = detectType(file.name, file.type);
  if (!fileType) {
    return NextResponse.json(
      { error: `${file.name} isn't a supported file type. Upload a PDF or DOCX.` },
      { status: 400 },
    );
  }
  if (file.size > MAX_SIZE_BYTES) {
    return NextResponse.json(
      { error: `${file.name} exceeds the 50 MB maximum.` },
      { status: 400 },
    );
  }

  const clientName =
    (form.get("clientName") as string | null)?.trim() || clientNameFromFile(file.name);
  const id = `doc_${crypto.randomUUID()}`;
  const fileSizeMb = file.size / (1024 * 1024);

  createDocument({
    id,
    fileName: file.name,
    clientName,
    fileType,
    fileSizeMb,
    uploadedBy: CURRENT_USER.name,
    status: "processing",
  });
  appendAudit({
    action: "uploaded",
    documentId: id,
    fileName: file.name,
    clientName,
    user: CURRENT_USER.name,
    detail: `${file.name} (${fileSizeMb.toFixed(1)} MB ${fileType.toUpperCase()})`,
  });
  appendAudit({
    action: "processing-started",
    documentId: id,
    fileName: file.name,
    clientName,
    user: CURRENT_USER.name,
    detail: "AI extraction started",
  });

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const fields = await extractPlanFields(buffer, fileType);
    const status = needsReview(fields) ? "needs-review" : "ready";
    // Record the uploaded file as the base document of this plan record, so
    // amendments can later be layered on top of it.
    const baseSource: PlanSource = {
      id: `src_${crypto.randomUUID()}`,
      role: "base",
      fileName: file.name,
      fileType,
      fileSizeMb,
      uploadedAt: new Date().toISOString(),
      uploadedBy: CURRENT_USER.name,
      effectiveDate: baseEffectiveDate(fields),
    };
    updateDocument(id, { fields, sources: [baseSource], status, errorMessage: null });
    appendAudit({
      action: "extraction-completed",
      documentId: id,
      fileName: file.name,
      clientName,
      user: CURRENT_USER.name,
      detail: `${fields.length} plan-design fields extracted${
        status === "needs-review"
          ? ` · ${fields.filter((f) => f.confidence === "low").length} flagged for review`
          : ""
      }`,
    });
    return NextResponse.json({ id, status });
  } catch (err) {
    const message =
      err instanceof ExtractionError
        ? err.message
        : "Extraction failed unexpectedly. Please try again.";
    updateDocument(id, { status: "error", errorMessage: message });
    appendAudit({
      action: "extraction-failed",
      documentId: id,
      fileName: file.name,
      clientName,
      user: CURRENT_USER.name,
      detail: message,
    });
    // Return the id (with 200) so the client can navigate to the document's
    // error state, which shows the reason.
    return NextResponse.json({ id, status: "error", error: message });
  }
}
