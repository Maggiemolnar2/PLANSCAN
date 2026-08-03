// Main client component for Screen 2 — Extraction Review & Edit.
// Holds the editable values in local state, supports filtering by category /
// search, surfaces edit count + low-confidence count, and exposes stubbed
// Save / Generate Review / Push to Salesforce actions.
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Button } from "../ui/Button";
import { TextInput } from "../ui/Input";
import { MaterialIcon } from "../ui/MaterialIcon";
import { StatusBadge } from "../ui/Badge";
import { EyebrowLabel } from "../ui/EyebrowLabel";
import { FieldGroup } from "./FieldGroup";
import { AmendmentPanel } from "./AmendmentPanel";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { FIELD_CATEGORY_ORDER } from "@/lib/mockData";
import { saveExtraction } from "@/lib/actions";
import type { FieldCategory, PlanDocument, PlanField, PlanSource } from "@/lib/types";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ExtractionReview({ doc }: { doc: PlanDocument }) {
  const fields = doc.fields ?? [];

  // Edits live on the client only. STUB: real save would persist to a backend.
  const initialValues = useMemo(() => {
    const m: Record<string, string> = {};
    fields.forEach((f) => {
      m[f.salesforceField] = f.value;
    });
    return m;
  }, [fields]);

  const [values, setValues] = useState<Record<string, string>>(initialValues);
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState<FieldCategory | "All">("All");
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  // Baseline the "edited" comparison against the last saved values, not the
  // original extraction, so saved edits stop counting as pending edits.
  const [baseline, setBaseline] = useState<Record<string, string>>(initialValues);

  const editedKeys = useMemo(() => {
    const s = new Set<string>();
    fields.forEach((f) => {
      const key = f.salesforceField;
      if ((values[key] ?? "") !== (baseline[key] ?? "")) s.add(key);
    });
    return s;
  }, [values, fields, baseline]);

  const lowConfCount = fields.filter((f) => f.confidence === "low").length;
  const conflictCount = fields.filter((f) => f.conflict).length;

  // Source list for the amendments panel. Legacy/seeded records have none, so
  // treat the document itself as an implicit base so the panel still renders.
  const sources: PlanSource[] =
    doc.sources && doc.sources.length > 0
      ? doc.sources
      : [
          {
            id: `${doc.id}-base`,
            role: "base",
            fileName: doc.fileName,
            fileType: doc.fileType,
            fileSizeMb: doc.fileSizeMb,
            uploadedAt: doc.uploadedAt,
            uploadedBy: doc.uploadedBy,
          },
        ];

  const filteredByCategory = useMemo(() => {
    const out = new Map<FieldCategory, PlanField[]>();
    const lowerSearch = search.trim().toLowerCase();
    fields.forEach((f) => {
      if (activeCategory !== "All" && f.category !== activeCategory) return;
      if (lowerSearch) {
        const haystack = `${f.label} ${f.salesforceField} ${values[f.salesforceField] ?? ""}`.toLowerCase();
        if (!haystack.includes(lowerSearch)) return;
      }
      const list = out.get(f.category) ?? [];
      list.push(f);
      out.set(f.category, list);
    });
    return out;
  }, [fields, activeCategory, search, values]);

  const visibleFieldCount = Array.from(filteredByCategory.values()).reduce(
    (n, list) => n + list.length,
    0,
  );

  function handleFieldChange(key: string, value: string) {
    setValues((prev) => ({ ...prev, [key]: value }));
    setSavedAt(null);
  }

  function handleFieldReset(key: string) {
    const original = fields.find((f) => f.salesforceField === key)?.value ?? "";
    setValues((prev) => ({ ...prev, [key]: original }));
    setSavedAt(null);
  }

  function handleResetAll() {
    // Undo unsaved edits back to the last saved (or original) values.
    setValues(baseline);
    setSavedAt(null);
    setSaveError(null);
  }

  async function handleSaveDraft() {
    setSaving(true);
    setSaveError(null);
    try {
      const result = await saveExtraction(doc.id, values);
      if (!result.ok) {
        setSaveError(result.error ?? "Could not save. Please try again.");
        return;
      }
      // New saved baseline: pending edits are now persisted.
      setBaseline({ ...values });
      setSavedAt(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      );
    } catch {
      setSaveError("Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* ── AI review note ───────────────────────────────────────────────── */}
      <div
        className="rounded-lg border border-blue-lightest/60 bg-blue-lightest/10 px-4 py-2.5 text-xs text-dark-neutral flex items-start gap-2"
        role="note"
      >
        <MaterialIcon name="smart_toy" size={16} className="text-blue-dark mt-0.5" />
        <span>
          <span className="font-semibold text-blue-dark uppercase tracking-wider mr-1">
            AI-extracted —
          </span>
          these values were pulled from the plan document by AI. Review each one
          (especially any flagged low-confidence) and correct as needed before
          generating the client review or pushing to Salesforce. Your edits are
          saved and logged.
        </span>
      </div>

      {/* ── Top breadcrumb + nav back ─────────────────────────────────────── */}
      <nav className="text-sm flex items-center gap-2 text-muted-neutral">
        <Link href="/" className="hover:text-blue-dark inline-flex items-center gap-1">
          <MaterialIcon name="arrow_back" size={16} />
          Analyze
        </Link>
        <span aria-hidden>/</span>
        <span className="text-dark-neutral font-semibold truncate max-w-[420px]">
          {doc.fileName}
        </span>
      </nav>

      {/* ── Document header ──────────────────────────────────────────────── */}
      <header className="rounded-xl bg-off-white border border-warm-white shadow-sm p-6 sm:p-8">
        <EyebrowLabel>
          <span className="text-blue-light">Extraction Review</span>
        </EyebrowLabel>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl sm:text-4xl font-semibold text-dark-neutral">
            {doc.clientName}
          </h1>
          <StatusBadge status={doc.status} />
        </div>
        <div className="mt-2 text-sm text-muted-neutral flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <MaterialIcon name="description" size={16} />
            {doc.fileName}
          </span>
          <span>
            {doc.fileType.toUpperCase()} · {doc.fileSizeMb.toFixed(1)} MB
          </span>
          <span>Uploaded {formatDate(doc.uploadedAt)} by {doc.uploadedBy}</span>
        </div>

        {/* Summary stats + actions */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-6 items-end">
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <SummaryStat icon="checklist" label="Fields Extracted" value={fields.length} accent="bg-blue-lightest/15 text-blue-dark" />
            <SummaryStat icon="verified" label="High Confidence" value={fields.filter((f) => f.confidence === "high").length} accent="bg-green-lightest/25 text-green-dark" />
            <SummaryStat icon="warning" label="Low Confidence" value={lowConfCount} accent="bg-orange-lightest/25 text-orange-dark" />
            <SummaryStat icon="edit" label="Your Edits" value={editedKeys.size} accent="bg-blue-lightest/20 text-blue-medium" />
          </dl>

          <div className="flex flex-wrap items-center gap-3 lg:justify-end">
            {saveError && (
              <span className="text-xs text-orange-dark font-semibold inline-flex items-center gap-1">
                <MaterialIcon name="error" size={14} />
                {saveError}
              </span>
            )}
            {!saveError && savedAt && (
              <span className="text-xs text-green-dark font-semibold inline-flex items-center gap-1">
                <MaterialIcon name="check_circle" size={14} />
                Saved at {savedAt}
              </span>
            )}
            {/* Persists edits to the database and appends an audit entry. */}
            <Button
              variant="secondary"
              type="button"
              onClick={handleSaveDraft}
              disabled={saving || editedKeys.size === 0}
            >
              <MaterialIcon name="save" size={18} />
              {saving ? "Saving…" : "Save Edits"}
            </Button>
            <Link
              href={`/documents/${doc.id}/review`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md border border-blue-dark text-sm font-semibold text-blue-dark hover:bg-blue-dark hover:text-off-white transition-colors"
            >
              <MaterialIcon name="preview" size={18} />
              Generate Client Review
            </Link>
            <Link
              href={`/documents/${doc.id}/push`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-dark text-off-white text-sm font-semibold hover:bg-blue-medium transition-colors"
            >
              <MaterialIcon name="cloud_upload" size={18} />
              Push to Salesforce
            </Link>
          </div>
        </div>

        {conflictCount > 0 && (
          <div className="mt-6 rounded-lg border-l-4 border-blue-dark bg-blue-lightest/15 p-4 flex items-start gap-3">
            <MaterialIcon name="rule" size={20} className="text-blue-dark mt-0.5" />
            <div className="text-sm">
              <span className="font-semibold text-blue-dark">
                {conflictCount} amendment conflict{conflictCount === 1 ? "" : "s"} to resolve.
              </span>{" "}
              <span className="text-dark-neutral">
                An amendment changed {conflictCount === 1 ? "a value" : "values"} you'd edited. Your edits are kept —
                review each and choose whether to accept the amendment's value.
              </span>
            </div>
          </div>
        )}

        {lowConfCount > 0 && (
          <div className="mt-6 rounded-lg border-l-4 border-orange-lightest bg-orange-lightest/10 p-4 flex items-start gap-3">
            <MaterialIcon name="warning" size={20} className="text-orange-dark mt-0.5" />
            <div className="text-sm">
              <span className="font-semibold text-orange-dark">
                {lowConfCount} field{lowConfCount === 1 ? "" : "s"} flagged for review.
              </span>{" "}
              <span className="text-dark-neutral">
                Open each one to compare the AI's value against the source excerpt before exporting.
              </span>
            </div>
          </div>
        )}
      </header>

      {/* ── Amendments: base document + layered amendments ────────────────── */}
      <AmendmentPanel docId={doc.id} sources={sources} />

      {/* ── Filter bar ───────────────────────────────────────────────────── */}
      <div className="rounded-xl bg-off-white border border-warm-white shadow-sm p-4 sticky top-2 z-10 backdrop-blur">
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1 max-w-sm">
            <MaterialIcon
              name="search"
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-neutral"
            />
            <TextInput
              type="search"
              aria-label="Search fields by label, Salesforce mapping, or value"
              placeholder="Search fields…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <CategoryChip
              label="All"
              active={activeCategory === "All"}
              count={fields.length}
              onClick={() => setActiveCategory("All")}
            />
            {FIELD_CATEGORY_ORDER.map((cat) => {
              const count = fields.filter((f) => f.category === cat).length;
              if (count === 0) return null;
              return (
                <CategoryChip
                  key={cat}
                  label={cat}
                  active={activeCategory === cat}
                  count={count}
                  onClick={() => setActiveCategory(cat)}
                />
              );
            })}
          </div>
          {editedKeys.size > 0 && (
            <button
              type="button"
              onClick={handleResetAll}
              className="ml-auto text-xs text-muted-neutral hover:text-blue-dark inline-flex items-center gap-1"
            >
              <MaterialIcon name="restart_alt" size={14} />
              Reset all edits
            </button>
          )}
        </div>
        <div className="mt-2 text-xs text-muted-neutral">
          Showing {visibleFieldCount} of {fields.length} fields
        </div>
      </div>

      {/* ── Field groups ─────────────────────────────────────────────────── */}
      {visibleFieldCount === 0 ? (
        <EmptyResults onClear={() => { setSearch(""); setActiveCategory("All"); }} />
      ) : (
        <div className="space-y-6">
          {FIELD_CATEGORY_ORDER.map((cat) => {
            const list = filteredByCategory.get(cat);
            if (!list || list.length === 0) return null;
            return (
              <FieldGroup
                key={cat}
                docId={doc.id}
                category={cat}
                fields={list}
                values={values}
                editedKeys={editedKeys}
                onFieldChange={handleFieldChange}
                onFieldReset={handleFieldReset}
              />
            );
          })}
        </div>
      )}

      {/* ── Footer legend ────────────────────────────────────────────────── */}
      <div className="rounded-lg bg-warm-white/60 p-4 text-xs text-muted-neutral flex flex-wrap items-center gap-x-6 gap-y-2">
        <span className="font-semibold uppercase tracking-wider text-dark-neutral">Legend</span>
        <ConfidenceBadge level="high" />
        <ConfidenceBadge level="medium" />
        <ConfidenceBadge level="low" />
        <span className="inline-flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-dark" />
          Edited values are highlighted and tracked for audit.
        </span>
      </div>
    </div>
  );
}

function SummaryStat({
  icon,
  label,
  value,
  accent,
}: {
  icon: string;
  label: string;
  value: number;
  accent: string;
}) {
  return (
    <div className="rounded-lg bg-off-white border border-warm-white p-3 flex items-center gap-3">
      <div className={`w-9 h-9 rounded-md flex items-center justify-center ${accent}`}>
        <MaterialIcon name={icon} size={20} />
      </div>
      <div className="leading-tight">
        <div className="text-xl font-semibold text-dark-neutral">{value}</div>
        <div className="text-[11px] text-muted-neutral">{label}</div>
      </div>
    </div>
  );
}

function CategoryChip({
  label,
  active,
  count,
  onClick,
}: {
  label: string;
  active: boolean;
  count: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-colors",
        active
          ? "bg-blue-dark text-off-white"
          : "bg-warm-white text-dark-neutral hover:bg-blue-dark/10 hover:text-blue-dark",
      ].join(" ")}
    >
      {label}
      <span
        className={`px-1.5 py-0.5 rounded-full text-[10px] ${
          active ? "bg-off-white/20 text-off-white" : "bg-off-white text-muted-neutral"
        }`}
      >
        {count}
      </span>
    </button>
  );
}

function EmptyResults({ onClear }: { onClear: () => void }) {
  return (
    <div className="rounded-xl bg-off-white border border-warm-white shadow-sm p-12 text-center">
      <MaterialIcon name="search_off" size={32} className="text-muted-neutral" />
      <h3 className="mt-3 text-lg font-semibold text-dark-neutral">No Matching Fields</h3>
      <p className="mt-1 text-sm text-muted-neutral max-w-sm mx-auto">
        Adjust your search or category filter to see extracted fields.
      </p>
      <div className="mt-4">
        <Button variant="secondary" type="button" onClick={onClear}>
          Clear Filters
        </Button>
      </div>
    </div>
  );
}
