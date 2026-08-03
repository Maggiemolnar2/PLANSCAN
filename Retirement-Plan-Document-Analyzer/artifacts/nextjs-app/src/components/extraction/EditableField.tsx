// Single editable plan-design field row used inside FieldGroup.
// Shows the label, the Salesforce mapping, an editable input, the AI
// confidence pill, an "Edited" indicator, an expandable source-text excerpt for
// low-confidence values, provenance (which document set the value), amendment
// change history, and any pending amendment conflict to resolve.
"use client";

import { useState, useTransition } from "react";
import { TextArea } from "../ui/Input";
import { MaterialIcon } from "../ui/MaterialIcon";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { resolveFieldConflict } from "@/lib/actions";
import type { PlanField } from "@/lib/types";

interface Props {
  docId: string;
  field: PlanField;
  value: string;
  edited: boolean;
  onChange: (value: string) => void;
  onReset: () => void;
}

export function EditableField({ docId, field, value, edited, onChange, onReset }: Props) {
  const [showSource, setShowSource] = useState(field.confidence === "low");
  const [showHistory, setShowHistory] = useState(false);
  const [resolving, startResolve] = useTransition();
  const hasSource = Boolean(field.sourceExcerpt);
  const history = field.history ?? [];
  const conflict = field.conflict;

  function resolve(resolution: "accept" | "keep") {
    startResolve(async () => {
      const res = await resolveFieldConflict(docId, field.salesforceField, resolution);
      if (res.ok) window.location.reload();
    });
  }

  return (
    <div
      className={[
        "py-5 grid grid-cols-1 md:grid-cols-[260px_1fr] gap-4 border-b border-warm-white last:border-b-0",
        edited ? "bg-blue-lightest/5 -mx-4 px-4 rounded-md" : "",
      ].join(" ")}
    >
      <div className="space-y-1.5">
        <div className="flex items-start gap-2">
          <label
            htmlFor={field.salesforceField}
            className="text-sm font-semibold text-dark-neutral leading-snug"
          >
            {field.label}
          </label>
          {edited && (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-dark uppercase tracking-wider mt-0.5"
              title="You've edited this value"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-blue-dark" />
              Edited
            </span>
          )}
        </div>
        <div className="text-[11px] font-mono text-muted-neutral truncate" title={field.salesforceField}>
          {field.salesforceField}
        </div>
        <ConfidenceBadge level={field.confidence} />
        {field.sourceLabel && field.sourceLabel !== "Base document" && (
          <div
            className="inline-flex items-center gap-1 text-[10px] font-semibold text-green-dark bg-green-lightest/25 px-1.5 py-0.5 rounded"
            title={
              field.effectiveDate
                ? `Set by ${field.sourceLabel}, effective ${field.effectiveDate}`
                : `Set by ${field.sourceLabel}`
            }
          >
            <MaterialIcon name="layers" size={12} />
            {field.sourceLabel}
            {field.effectiveDate ? ` · ${field.effectiveDate}` : ""}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <TextArea
          id={field.salesforceField}
          value={value}
          rows={value.length > 80 ? 2 : 1}
          onChange={(e) => onChange(e.target.value)}
        />

        {field.confidence !== "high" && field.confidenceReason && (
          <p
            className={[
              "flex items-start gap-1.5 text-xs leading-snug",
              field.confidence === "low" ? "text-orange-dark" : "text-muted-neutral",
            ].join(" ")}
          >
            <MaterialIcon
              name={field.confidence === "low" ? "warning" : "rule"}
              size={14}
              className="mt-0.5 shrink-0"
            />
            <span>
              <span className="font-semibold">
                Why {field.confidence} confidence:
              </span>{" "}
              {field.confidenceReason}
            </span>
          </p>
        )}

        <div className="flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            {hasSource && (
              <button
                type="button"
                onClick={() => setShowSource((v) => !v)}
                aria-expanded={showSource}
                aria-controls={`${field.salesforceField}-source`}
                className="inline-flex items-center gap-1 text-blue-dark font-semibold hover:underline"
              >
                <MaterialIcon name={showSource ? "expand_less" : "format_quote"} size={14} />
                {showSource ? "Hide source" : "View source excerpt"}
              </button>
            )}
            {field.confidence === "low" && !hasSource && (
              <span className="text-orange-dark font-semibold">Verify against source document</span>
            )}
          </div>
          {edited && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-muted-neutral hover:text-blue-dark"
            >
              <MaterialIcon name="restart_alt" size={14} />
              Reset to extracted value
            </button>
          )}
        </div>

        {hasSource && showSource && (
          <blockquote
            id={`${field.salesforceField}-source`}
            className="rounded-md border-l-4 border-orange-lightest bg-orange-lightest/10 px-3 py-2 text-xs text-dark-neutral italic"
          >
            <span className="font-semibold not-italic uppercase tracking-wider text-[10px] text-orange-dark mr-2">
              Source
            </span>
            {field.sourceExcerpt}
          </blockquote>
        )}

        {/* Amendment conflict: reviewer edited this, an amendment wants to change it. */}
        {conflict && (
          <div className="rounded-md border border-blue-dark/40 bg-blue-lightest/15 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-blue-dark">
              <MaterialIcon name="rule" size={14} />
              {conflict.sourceLabel}
              {conflict.effectiveDate ? ` (effective ${conflict.effectiveDate})` : ""} would change this value
            </div>
            <dl className="mt-2 space-y-1.5">
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-muted-neutral">Your edited value</dt>
                <dd className="text-dark-neutral">{value}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-muted-neutral">Amendment proposes</dt>
                <dd className="text-dark-neutral font-medium">{conflict.proposedValue}</dd>
              </div>
            </dl>
            {conflict.confidenceReason && (
              <p className="mt-1.5 text-muted-neutral">{conflict.confidenceReason}</p>
            )}
            {conflict.sourceExcerpt && (
              <blockquote className="mt-1.5 border-l-2 border-blue-dark/30 pl-2 italic text-muted-neutral">
                {conflict.sourceExcerpt}
              </blockquote>
            )}
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                disabled={resolving}
                onClick={() => resolve("accept")}
                className="inline-flex items-center gap-1 rounded-md bg-blue-dark px-2.5 py-1 font-semibold text-off-white hover:bg-blue-medium disabled:opacity-60"
              >
                <MaterialIcon name="check" size={14} />
                Use amendment's value
              </button>
              <button
                type="button"
                disabled={resolving}
                onClick={() => resolve("keep")}
                className="inline-flex items-center gap-1 rounded-md border border-blue-dark px-2.5 py-1 font-semibold text-blue-dark hover:bg-blue-dark/10 disabled:opacity-60"
              >
                Keep mine
              </button>
              {resolving && <MaterialIcon name="autorenew" size={14} className="animate-spin text-blue-dark" />}
            </div>
          </div>
        )}

        {/* Change history: what amendments have altered this provision over time. */}
        {history.length > 0 && (
          <div className="text-xs">
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              aria-expanded={showHistory}
              className="inline-flex items-center gap-1 text-blue-dark font-semibold hover:underline"
            >
              <MaterialIcon name={showHistory ? "expand_less" : "history"} size={14} />
              {showHistory
                ? "Hide change history"
                : `Change history (${history.length})`}
            </button>
            {showHistory && (
              <ol className="mt-2 space-y-2 border-l-2 border-warm-white pl-3">
                {history.map((h, i) => (
                  <li key={`${h.sourceId}-${i}`} className="leading-snug">
                    <div className="font-semibold text-dark-neutral">
                      {h.sourceLabel}
                      {h.effectiveDate ? ` · effective ${h.effectiveDate}` : ""}
                    </div>
                    <div className="text-muted-neutral">
                      <span className="line-through">{h.previousValue}</span>
                      <MaterialIcon name="arrow_forward" size={12} className="mx-1 align-middle" />
                      <span className="text-dark-neutral">{h.newValue}</span>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
