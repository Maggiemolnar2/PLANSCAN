// POST /api/documents/[id]/amendments — add an amendment to an existing plan
// record and layer its changes onto the current provisions.
//
// Unlike /api/extract (which creates a brand-new record), this appends to an
// existing one: it analyzes only what the amendment changes, updates those
// fields in place (recording before→after history), preserves the reviewer's
// edits by flagging conflicts instead of overwriting, and adds the amendment to
// the record's ordered source list.
import { NextResponse } from "next/server";
import { getDocument, updateDocument, appendAudit } from "@/lib/db";
import { analyzeAmendment, ExtractionError } from "@/lib/extraction";
import { applyAmendmentChanges, sourceLabel } from "@/lib/amendments";
import { CURRENT_USER } from "@/lib/mockData";
import type { PlanSource } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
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

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const doc = getDocument(id);
  if (!doc) {
    return NextResponse.json({ error: "Document not found." }, { status: 404 });
  }
  if (!doc.fields || doc.fields.length === 0) {
    return NextResponse.json(
      { error: "This record has no extracted provisions yet, so there's nothing to amend." },
      { status: 409 },
    );
  }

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

  const fileSizeMb = file.size / (1024 * 1024);

  // Legacy/seeded records may have no source list yet — synthesize an implicit
  // base entry from the document itself so the timeline is complete.
  const existingSources: PlanSource[] =
    doc.sources && doc.sources.length > 0
      ? doc.sources
      : [
          {
            id: `src_${crypto.randomUUID()}`,
            role: "base",
            fileName: doc.fileName,
            fileType: doc.fileType,
            fileSizeMb: doc.fileSizeMb,
            uploadedAt: doc.uploadedAt,
            uploadedBy: doc.uploadedBy,
          },
        ];

  const amendmentOrdinal =
    existingSources.filter((s) => s.role === "amendment").length + 1;

  appendAudit({
    action: "amendment-added",
    documentId: id,
    fileName: file.name,
    clientName: doc.clientName,
    user: CURRENT_USER.name,
    detail: `Amendment ${amendmentOrdinal}: ${file.name} (${fileSizeMb.toFixed(1)} MB ${fileType.toUpperCase()})`,
  });

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const analysis = await analyzeAmendment(buffer, fileType, doc.fields);

    const amendmentSource: PlanSource = {
      id: `src_${crypto.randomUUID()}`,
      role: "amendment",
      fileName: file.name,
      fileType,
      fileSizeMb,
      uploadedAt: new Date().toISOString(),
      uploadedBy: CURRENT_USER.name,
      effectiveDate: analysis.effectiveDate || undefined,
      changeSummary: analysis.changeSummary || undefined,
      ordinal: amendmentOrdinal,
    };

    const result = applyAmendmentChanges(
      doc.fields,
      analysis.changes,
      amendmentSource,
      amendmentSource.uploadedAt,
    );

    const hasConflicts = result.fields.some((f) => f.conflict);
    const hasLowConf = result.fields.some((f) => f.confidence === "low");
    const status = hasConflicts || hasLowConf ? "needs-review" : "ready";

    updateDocument(id, {
      fields: result.fields,
      sources: [...existingSources, amendmentSource],
      status,
    });

    const label = sourceLabel(amendmentSource);
    const detailParts = [
      `${label} layered`,
      result.applied > 0 ? `${result.applied} provision${result.applied === 1 ? "" : "s"} updated` : null,
      result.conflicts > 0
        ? `${result.conflicts} conflict${result.conflicts === 1 ? "" : "s"} flagged (your edits preserved)`
        : null,
      result.applied === 0 && result.conflicts === 0 ? "no provision changes detected" : null,
    ].filter(Boolean);

    appendAudit({
      action: "amendment-layered",
      documentId: id,
      fileName: file.name,
      clientName: doc.clientName,
      user: CURRENT_USER.name,
      detail: detailParts.join(" · "),
    });

    return NextResponse.json({
      id,
      status,
      applied: result.applied,
      conflicts: result.conflicts,
      changeSummary: analysis.changeSummary,
      effectiveDate: analysis.effectiveDate,
      changedLabels: result.changedLabels,
    });
  } catch (err) {
    const message =
      err instanceof ExtractionError
        ? err.message
        : "Amendment analysis failed unexpectedly. Please try again.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
