// Pure helpers that synthesize an audit log from the mock document set.
// Every entry is deterministic so the page renders the same on every load.
// In production these would come from an append-only audit table written by
// each user-facing action (upload, edit, send, push, etc.).
import { MOCK_DOCUMENTS } from "./mockData";
import type { PlanDocument } from "./types";

export type AuditAction =
  | "uploaded"
  | "processing-started"
  | "extraction-completed"
  | "extraction-failed"
  | "fields-edited"
  | "amendment-added"
  | "amendment-layered"
  | "review-generated"
  | "review-sent"
  | "salesforce-pushed";

export interface AuditEntry {
  id: string;
  timestamp: string; // ISO
  user: string;
  action: AuditAction;
  documentId: string;
  fileName: string;
  clientName: string;
  // Free-text detail rendered alongside the action label.
  detail: string;
}

export const ACTION_META: Record<
  AuditAction,
  { label: string; icon: string; tone: "blue" | "green" | "yellow" | "orange" | "muted" }
> = {
  uploaded: { label: "Uploaded", icon: "cloud_upload", tone: "blue" },
  "processing-started": { label: "Processing Started", icon: "autorenew", tone: "muted" },
  "extraction-completed": { label: "Extraction Completed", icon: "task_alt", tone: "green" },
  "extraction-failed": { label: "Extraction Failed", icon: "error", tone: "orange" },
  "fields-edited": { label: "Fields Edited", icon: "edit", tone: "yellow" },
  "amendment-added": { label: "Amendment Added", icon: "note_add", tone: "blue" },
  "amendment-layered": { label: "Amendment Layered", icon: "layers", tone: "green" },
  "review-generated": { label: "Client Review Generated", icon: "preview", tone: "blue" },
  "review-sent": { label: "Client Review Sent", icon: "send", tone: "green" },
  "salesforce-pushed": { label: "Pushed to Salesforce", icon: "cloud_done", tone: "blue" },
};

function addMinutes(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60_000).toISOString();
}

function hash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

// Build a per-document timeline. Order chosen to match the real product flow.
function entriesForDoc(doc: PlanDocument): AuditEntry[] {
  const out: AuditEntry[] = [];
  const base = doc.uploadedAt;
  const seed = hash(doc.id);

  const push = (
    offsetMin: number,
    action: AuditAction,
    detail: string,
    user: string = doc.uploadedBy,
  ) => {
    out.push({
      id: `${doc.id}:${action}:${offsetMin}`,
      timestamp: addMinutes(base, offsetMin),
      user,
      action,
      documentId: doc.id,
      fileName: doc.fileName,
      clientName: doc.clientName,
      detail,
    });
  };

  push(
    0,
    "uploaded",
    `${doc.fileName} (${doc.fileSizeMb.toFixed(1)} MB ${doc.fileType.toUpperCase()})`,
  );
  push(1, "processing-started", "AI extraction queued");

  if (doc.status === "processing") {
    return out;
  }

  if (doc.status === "error") {
    push(
      4,
      "extraction-failed",
      "Document could not be parsed — file may be scanned-image only",
    );
    return out;
  }

  // ready / needs-review
  const fieldCount = doc.fields?.length ?? 0;
  push(3, "extraction-completed", `${fieldCount} plan-design fields extracted`);

  // ~70% of analyzed docs got at least one field edited.
  if (seed % 10 < 7) {
    const editCount = (seed % 5) + 1;
    push(
      45,
      "fields-edited",
      `${editCount} field${editCount === 1 ? "" : "s"} edited and saved as draft`,
    );
  }

  // ~50% generated a client review.
  if (seed % 2 === 0) {
    push(120, "review-generated", "Branded client one-pager generated");
    // ~half of those were sent.
    if ((seed >> 1) % 2 === 0) {
      push(
        130,
        "review-sent",
        `Emailed to plan.sponsor@${doc.clientName.toLowerCase().replace(/[^a-z0-9]+/g, "")}.example`,
      );
    }
  }

  // ~40% pushed to Salesforce.
  if (seed % 5 < 2) {
    push(200, "salesforce-pushed", `${fieldCount} fields written to MOCK-PLAN record`);
  }

  return out;
}

export function buildAuditLog(docs: PlanDocument[] = MOCK_DOCUMENTS): AuditEntry[] {
  const all = docs.flatMap(entriesForDoc);
  // Newest first.
  return all.sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1));
}

export function uniqueUsers(entries: AuditEntry[]): string[] {
  return Array.from(new Set(entries.map((e) => e.user))).sort();
}
