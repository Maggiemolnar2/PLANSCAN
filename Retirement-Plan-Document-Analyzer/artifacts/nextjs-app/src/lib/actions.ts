"use server";
// Server Actions for mutations invoked from client components.
// These persist edits, send client emails, and record Salesforce pushes,
// each writing an attributable entry to the audit log.
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { getDocument, updateDocument, appendAudit } from "./db";
import { sendClientReviewEmail, EmailError } from "./email";
import { CURRENT_USER } from "./mockData";

export interface ActionResult {
  ok: boolean;
  error?: string;
  savedAt?: string;
}

/** Persist edited field values for a document and log the edits. */
const SaveValuesSchema = z.record(z.string(), z.string());

export async function saveExtraction(
  docId: string,
  values: Record<string, string>,
): Promise<ActionResult> {
  if (typeof docId !== "string" || docId.length === 0) {
    return { ok: false, error: "A document id is required." };
  }
  if (!SaveValuesSchema.safeParse(values).success) {
    return { ok: false, error: "Invalid field values." };
  }
  const doc = getDocument(docId);
  if (!doc || !doc.fields) return { ok: false, error: "Document not found." };

  let editCount = 0;
  const updated = doc.fields.map((f) => {
    const next = values[f.salesforceField];
    if (next !== undefined && next !== f.value) {
      editCount += 1;
      // Mark the field as reviewer-edited so a later amendment won't silently
      // overwrite it — it'll be flagged as a conflict for the reviewer instead.
      return { ...f, value: next, edited: true };
    }
    return f;
  });

  updateDocument(docId, { fields: updated });
  if (editCount > 0) {
    appendAudit({
      action: "fields-edited",
      documentId: docId,
      fileName: doc.fileName,
      clientName: doc.clientName,
      user: CURRENT_USER.name,
      detail: `${editCount} field${editCount === 1 ? "" : "s"} edited and saved`,
    });
  }

  revalidatePath(`/documents/${docId}`);
  revalidatePath(`/documents/${docId}/review`);
  revalidatePath(`/documents/${docId}/push`);
  revalidatePath("/audit");
  return { ok: true, savedAt: new Date().toISOString() };
}

/**
 * Resolve a conflict flagged when an amendment tried to change a field the
 * reviewer had already edited. "accept" takes the amendment's proposed value
 * (recording history); "keep" keeps the reviewer's value. Either way the
 * conflict is cleared.
 */
export async function resolveFieldConflict(
  docId: string,
  salesforceField: string,
  resolution: "accept" | "keep",
): Promise<ActionResult> {
  if (typeof docId !== "string" || docId.length === 0) {
    return { ok: false, error: "A document id is required." };
  }
  const doc = getDocument(docId);
  if (!doc || !doc.fields) return { ok: false, error: "Document not found." };

  const field = doc.fields.find((f) => f.salesforceField === salesforceField);
  if (!field || !field.conflict) {
    return { ok: false, error: "No pending conflict on that field." };
  }
  const conflict = field.conflict;

  const updated = doc.fields.map((f) => {
    if (f.salesforceField !== salesforceField) return f;
    if (resolution === "keep") {
      // Keep the reviewer's value; just drop the conflict.
      return { ...f, conflict: undefined };
    }
    // Accept the amendment's value: record before→after and clear the edit lock.
    const entry = {
      sourceId: conflict.sourceId,
      sourceLabel: conflict.sourceLabel,
      effectiveDate: conflict.effectiveDate,
      previousValue: f.value,
      newValue: conflict.proposedValue,
      changedAt: new Date().toISOString(),
    };
    return {
      ...f,
      value: conflict.proposedValue,
      confidence: conflict.confidence,
      confidenceReason: conflict.confidenceReason,
      sourceExcerpt: conflict.sourceExcerpt,
      sourceId: conflict.sourceId,
      sourceLabel: conflict.sourceLabel,
      effectiveDate: conflict.effectiveDate,
      edited: false,
      conflict: undefined,
      history: [...(f.history ?? []), entry],
    };
  });

  updateDocument(docId, { fields: updated });
  // If no conflicts remain and nothing is low-confidence, the record is ready.
  const stillNeedsReview = updated.some((f) => f.conflict || f.confidence === "low");
  updateDocument(docId, { status: stillNeedsReview ? "needs-review" : "ready" });

  appendAudit({
    action: "fields-edited",
    documentId: docId,
    fileName: doc.fileName,
    clientName: doc.clientName,
    user: CURRENT_USER.name,
    detail:
      resolution === "accept"
        ? `Conflict on "${field.label}" resolved — accepted ${conflict.sourceLabel}'s value`
        : `Conflict on "${field.label}" resolved — kept reviewer's value over ${conflict.sourceLabel}`,
  });

  revalidatePath(`/documents/${docId}`);
  revalidatePath(`/documents/${docId}/review`);
  revalidatePath(`/documents/${docId}/push`);
  revalidatePath("/audit");
  return { ok: true, savedAt: new Date().toISOString() };
}

/** Send the branded client review by email via Resend and log it. */
const ReviewEmailSchema = z.object({
  recipients: z.array(z.string().email()).min(1, "At least one recipient email is required."),
  subject: z.string().trim().min(1, "A subject is required."),
  body: z.string(),
});

export async function sendReviewEmail(
  docId: string,
  input: { recipients: string[]; subject: string; body: string },
): Promise<ActionResult> {
  if (typeof docId !== "string" || docId.length === 0) {
    return { ok: false, error: "A document id is required." };
  }
  const parsed = ReviewEmailSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid email details." };
  }

  const doc = getDocument(docId);
  if (!doc || !doc.fields) return { ok: false, error: "Document not found." };

  try {
    await sendClientReviewEmail({
      to: parsed.data.recipients,
      subject: parsed.data.subject,
      body: parsed.data.body,
      doc,
    });
  } catch (err) {
    const message =
      err instanceof EmailError
        ? err.message
        : "The email could not be sent. Please try again.";
    return { ok: false, error: message };
  }

  appendAudit({
    action: "review-sent",
    documentId: docId,
    fileName: doc.fileName,
    clientName: doc.clientName,
    user: CURRENT_USER.name,
    detail: `Emailed to ${parsed.data.recipients.join(", ")}`,
  });
  revalidatePath("/audit");
  return { ok: true };
}
