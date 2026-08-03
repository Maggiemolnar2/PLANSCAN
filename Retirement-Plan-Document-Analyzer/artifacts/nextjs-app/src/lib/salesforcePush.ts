// Pure helpers for the mock Salesforce push.
// All IDs and "existing record" values are synthesized deterministically from
// the document so the screen renders the same content on every visit.
// No real Salesforce API calls are made anywhere in this codebase.
import { FIELD_CATEGORY_ORDER } from "./mockData";
import type { FieldCategory, PlanDocument, PlanField } from "./types";

export interface MappingRow {
  field: PlanField;
  newValue: string;
  // Only present for "updated" rows so the UI can show before → after.
  previousValue?: string;
  status: "new" | "updated" | "unchanged";
}

export interface MappingGroup {
  category: FieldCategory;
  rows: MappingRow[];
}

export interface SalesforceTarget {
  accountId: string;
  accountName: string;
  planRecordId: string;
  planRecordExists: boolean;
}

// Deterministic pseudo-random helper based on the document ID so the same
// doc always shows the same mock Salesforce IDs and "before" values.
function hash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

// Mock IDs are deliberately prefixed with "MOCK-" and use only uppercase
// hex-ish chars so they cannot be mistaken for real Salesforce IDs.
function mockId(label: string, seed: number) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let n = seed;
  let out = "";
  for (let i = 0; i < 8; i++) {
    out += chars[n % chars.length];
    n = Math.floor(n / chars.length) + 7 + i;
  }
  return `MOCK-${label}-${out}`;
}

export function buildSalesforceTarget(doc: PlanDocument): SalesforceTarget {
  const seed = hash(doc.id + doc.clientName);
  const planRecordExists = seed % 3 !== 0; // ~2/3 of docs already have a Plan record
  return {
    accountId: mockId("ACCT", seed),
    accountName: doc.clientName,
    planRecordId: mockId("PLAN", seed + 17),
    planRecordExists,
  };
}

// Synthesize a believable-but-clearly-mock "previous" value for an updated
// row. Strategies vary by field type so the diff feels plausible.
function fakePreviousValue(field: PlanField, seed: number): string {
  const v = field.value;
  if (!v || v === "—") return "(blank)";
  // Numeric % values: nudge by ±1.
  const pctMatch = v.match(/^(\d+(?:\.\d+)?)\s*%/);
  if (pctMatch) {
    const n = parseFloat(pctMatch[1]);
    const delta = seed % 2 === 0 ? -1 : 1;
    return v.replace(pctMatch[1], Math.max(0, n + delta).toString());
  }
  // Years like "2024" / months / days.
  const yearMatch = v.match(/\b(19|20)\d{2}\b/);
  if (yearMatch) {
    const y = parseInt(yearMatch[0], 10);
    return v.replace(yearMatch[0], String(y - 1));
  }
  // Otherwise just show "(blank)" — represents a field that wasn't set before.
  return "(blank)";
}

export function buildMappingGroups(
  doc: PlanDocument,
  target: SalesforceTarget,
  values?: Record<string, string>,
): MappingGroup[] {
  const fields = doc.fields ?? [];
  const seed = hash(doc.id);
  const groups: MappingGroup[] = [];

  for (const cat of FIELD_CATEGORY_ORDER) {
    const catFields = fields.filter((f) => f.category === cat);
    if (catFields.length === 0) continue;

    const rows: MappingRow[] = catFields.map((field, i) => {
      const newValue = values?.[field.salesforceField] ?? field.value;
      let status: MappingRow["status"];
      if (!target.planRecordExists) {
        status = "new";
      } else {
        // Mark a deterministic ~70% of fields as "updated" and the rest as
        // "unchanged" so the UI shows a realistic mix.
        const slot = (seed + i + cat.length) % 10;
        status = slot < 7 ? "updated" : "unchanged";
      }
      const previousValue =
        status === "updated"
          ? fakePreviousValue(field, seed + i)
          : undefined;
      return { field, newValue, previousValue, status };
    });

    groups.push({ category: cat, rows });
  }

  return groups;
}

export interface PushSummary {
  total: number;
  created: number;
  updated: number;
  unchanged: number;
}

export function summarizeMapping(groups: MappingGroup[]): PushSummary {
  let created = 0;
  let updated = 0;
  let unchanged = 0;
  for (const g of groups) {
    for (const r of g.rows) {
      if (r.status === "new") created += 1;
      else if (r.status === "updated") updated += 1;
      else unchanged += 1;
    }
  }
  return { total: created + updated + unchanged, created, updated, unchanged };
}
