// Shared TypeScript types for the Plan Document Analyzer.
// These describe both the persisted (SQLite) records and the API/UI shapes.

export type ExtractionStatus =
  | "queued"
  | "processing"
  | "ready"
  | "needs-review"
  | "error";

export type ConfidenceLevel = "high" | "medium" | "low";

// Categories used to group the ~55 plan-design fields on the Review screen.
// Kept loose here so later screens can refine.
export type FieldCategory =
  | "Plan Identity"
  | "Eligibility"
  | "Contributions"
  | "Vesting"
  | "Compensation"
  | "Distributions"
  | "Testing & Compliance"
  | "Recordkeeping";

// One entry in a field's amendment history: what an amendment changed the value
// from/to, and when it took effect. Ordered oldest → newest.
export interface FieldHistoryEntry {
  sourceId: string; // PlanSource.id that made the change
  sourceLabel: string; // e.g. "Amendment 2 (2022 Restatement)"
  effectiveDate?: string; // as stated on the amendment, if known
  previousValue: string;
  newValue: string;
  changedAt: string; // ISO — when the amendment was layered onto the record
}

// A pending conflict: an amendment wants to change a provision the reviewer has
// already hand-edited. We never silently overwrite an edit — we surface this so
// the reviewer decides. Cleared once resolved.
export interface FieldConflict {
  sourceId: string;
  sourceLabel: string;
  effectiveDate?: string;
  proposedValue: string;
  confidence: ConfidenceLevel;
  confidenceReason?: string;
  sourceExcerpt?: string;
}

export interface PlanField {
  label: string;
  salesforceField: string;
  category: FieldCategory;
  value: string;
  confidence: ConfidenceLevel;
  // Why this field is not "high" confidence — shown next to the badge for any
  // medium/low field so reviewers see the reasoning, not just the level.
  confidenceReason?: string;
  // Source excerpt from the original document, surfaced when confidence is low.
  sourceExcerpt?: string;
  // True once a reviewer has hand-edited this value. Protects it from being
  // silently overwritten when a later amendment is layered on (see FieldConflict).
  edited?: boolean;
  // Which source document currently determines this value — the base document,
  // or a specific amendment that most recently changed it.
  sourceId?: string;
  sourceLabel?: string;
  // Effective date of the source that set the current value, when known.
  effectiveDate?: string;
  // Amendment change history for this provision, oldest → newest.
  history?: FieldHistoryEntry[];
  // Set when a layered amendment wants to change a value the reviewer edited.
  conflict?: FieldConflict;
}

// One uploaded document within a plan record: the base document, or an amendment
// layered on top of it later. A PlanDocument owns an ordered list of these.
export type PlanSourceRole = "base" | "amendment";

export interface PlanSource {
  id: string;
  role: PlanSourceRole;
  fileName: string;
  fileType: "pdf" | "docx";
  fileSizeMb: number;
  uploadedAt: string; // ISO
  uploadedBy: string;
  // Effective date of this document, as stated in it (amendments) or derived
  // from the plan's effective date (base). May be unknown.
  effectiveDate?: string;
  // One-line summary of what an amendment changed; empty for the base document.
  changeSummary?: string;
  // Ordinal shown to users, e.g. "Amendment 1", "Amendment 2".
  ordinal?: number;
}

export interface PlanDocument {
  id: string;
  fileName: string;
  clientName: string;
  fileType: "pdf" | "docx";
  fileSizeMb: number;
  uploadedAt: string; // ISO date string
  uploadedBy: string;
  status: ExtractionStatus;
  // Populated once AI extraction completes.
  fields?: PlanField[];
  // Ordered source documents making up this record: base first, then each
  // amendment in the order it was added. Absent on legacy/seeded records, which
  // are treated as a single implicit base document.
  sources?: PlanSource[];
  // Set when status is "error" — a user-facing reason the extraction failed.
  errorMessage?: string;
}
