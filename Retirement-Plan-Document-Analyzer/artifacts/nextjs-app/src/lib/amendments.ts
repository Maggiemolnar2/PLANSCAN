// Pure logic for layering an amendment's changes onto a plan record's fields.
// Kept side-effect-free (no DB, no network) so it's easy to reason about and
// test: given the current fields + an amendment's changes, produce the next
// fields. The rules follow the product decision "layer, but keep my edits":
//
//  - A field the amendment doesn't touch is left exactly as-is.
//  - A field the amendment changes that the reviewer has NOT hand-edited is
//    updated in place, with a history entry recording the before→after.
//  - A field the amendment changes that the reviewer HAS hand-edited is never
//    silently overwritten — instead a conflict is attached for the reviewer to
//    resolve.
import type {
  PlanField,
  PlanSource,
  FieldHistoryEntry,
} from "./types";
import type { AmendmentChange } from "./extraction";

/** Human-facing label for a source document, used in badges and history. */
export function sourceLabel(source: Pick<PlanSource, "role" | "ordinal">): string {
  if (source.role === "base") return "Base document";
  return source.ordinal ? `Amendment ${source.ordinal}` : "Amendment";
}

export interface ApplyResult {
  fields: PlanField[];
  applied: number; // fields whose value was updated
  conflicts: number; // edited fields flagged instead of overwritten
  changedLabels: string[]; // field labels touched (applied or flagged)
}

export function applyAmendmentChanges(
  fields: PlanField[],
  changes: AmendmentChange[],
  source: PlanSource,
  changedAt: string,
): ApplyResult {
  const label = sourceLabel(source);
  const byKey = new Map(changes.map((c) => [c.salesforceField, c]));
  let applied = 0;
  let conflicts = 0;
  const changedLabels: string[] = [];

  const next = fields.map((f) => {
    const change = byKey.get(f.salesforceField);
    if (!change) return f;
    // No-op if the amendment restates the same value already on record.
    if (change.value === f.value) return f;

    if (f.edited) {
      // Reviewer edited this — surface the amendment's intent, don't clobber it.
      conflicts += 1;
      changedLabels.push(f.label);
      return {
        ...f,
        conflict: {
          sourceId: source.id,
          sourceLabel: label,
          effectiveDate: source.effectiveDate,
          proposedValue: change.value,
          confidence: change.confidence,
          confidenceReason: change.confidenceReason || undefined,
          sourceExcerpt: change.sourceExcerpt || undefined,
        },
      };
    }

    applied += 1;
    changedLabels.push(f.label);
    const entry: FieldHistoryEntry = {
      sourceId: source.id,
      sourceLabel: label,
      effectiveDate: source.effectiveDate,
      previousValue: f.value,
      newValue: change.value,
      changedAt,
    };
    return {
      ...f,
      value: change.value,
      confidence: change.confidence,
      confidenceReason: change.confidenceReason || undefined,
      sourceExcerpt: change.sourceExcerpt || undefined,
      sourceId: source.id,
      sourceLabel: label,
      effectiveDate: source.effectiveDate,
      history: [...(f.history ?? []), entry],
    };
  });

  return { fields: next, applied, conflicts, changedLabels };
}

// Best-effort effective date for the base document: prefer the plan's restated
// effective date, then its original effective date, from the extracted fields.
export function baseEffectiveDate(fields: PlanField[]): string | undefined {
  const pick = (key: string) => {
    const v = fields.find((f) => f.salesforceField === key)?.value?.trim();
    return v && !/not specified/i.test(v) ? v : undefined;
  };
  return pick("plan_s_restated_effective_date__c") ?? pick("plan_effective_date_c");
}
