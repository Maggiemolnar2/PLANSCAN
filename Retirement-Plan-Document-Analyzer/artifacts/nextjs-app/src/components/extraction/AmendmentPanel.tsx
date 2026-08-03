// Amendments panel on the Extraction Review screen.
// Shows the ordered source documents making up this plan record (base document
// first, then each amendment with its effective date + what it changed) and
// lets the reviewer add a new amendment, which is layered onto the current
// provisions server-side.
"use client";

import { useCallback, useRef, useState } from "react";
import { Button } from "../ui/Button";
import { MaterialIcon } from "../ui/MaterialIcon";
import { EyebrowLabel } from "../ui/EyebrowLabel";
import type { PlanSource } from "@/lib/types";

const ACCEPTED_EXTENSIONS = [".pdf", ".docx"];
const MAX_SIZE_MB = 50;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

type UploadState =
  | { kind: "idle" }
  | { kind: "uploading"; fileName: string }
  | { kind: "done"; message: string }
  | { kind: "error"; message: string };

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function AmendmentPanel({
  docId,
  sources,
}: {
  docId: string;
  sources: PlanSource[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<UploadState>({ kind: "idle" });

  const upload = useCallback(
    (file: File) => {
      const lower = file.name.toLowerCase();
      if (!ACCEPTED_EXTENSIONS.some((ext) => lower.endsWith(ext))) {
        setState({ kind: "error", message: `${file.name} isn't a PDF or DOCX.` });
        return;
      }
      if (file.size > MAX_SIZE_BYTES) {
        setState({ kind: "error", message: `${file.name} exceeds ${MAX_SIZE_MB} MB.` });
        return;
      }

      setState({ kind: "uploading", fileName: file.name });
      const form = new FormData();
      form.append("file", file);
      fetch(`/api/documents/${docId}/amendments`, { method: "POST", body: form })
        .then(async (res) => {
          const data = (await res.json().catch(() => ({}))) as {
            error?: string;
            applied?: number;
            conflicts?: number;
            changeSummary?: string;
          };
          if (!res.ok) {
            setState({
              kind: "error",
              message: data.error ?? "Could not layer that amendment. Please try again.",
            });
            return;
          }
          const bits = [
            data.applied ? `${data.applied} provision${data.applied === 1 ? "" : "s"} updated` : null,
            data.conflicts ? `${data.conflicts} conflict${data.conflicts === 1 ? "" : "s"} flagged` : null,
          ].filter(Boolean);
          setState({
            kind: "done",
            message: bits.length
              ? `Amendment layered — ${bits.join(", ")}. Refreshing…`
              : "Amendment added — no provision changes detected. Refreshing…",
          });
          // Full reload so the review grid re-reads the freshly layered values.
          setTimeout(() => window.location.reload(), 900);
        })
        .catch(() => {
          setState({ kind: "error", message: "Network error while adding the amendment." });
        });
    },
    [docId],
  );

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (inputRef.current) inputRef.current.value = "";
      if (!files || files.length === 0) return;
      upload(files[0]);
    },
    [upload],
  );

  const busy = state.kind === "uploading";
  const amendments = sources.filter((s) => s.role === "amendment");

  return (
    <section className="rounded-xl bg-off-white border border-warm-white shadow-sm p-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <EyebrowLabel>Plan Documents</EyebrowLabel>
          <h2 className="mt-1 text-xl font-semibold text-dark-neutral">
            Base Document &amp; Amendments
          </h2>
          <p className="text-sm text-muted-neutral mt-0.5">
            {amendments.length === 0
              ? "Add an amendment (restatement or plan change) to update the provisions below without starting over."
              : `${amendments.length} amendment${amendments.length === 1 ? "" : "s"} layered onto the base document, in effect order.`}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Button
            variant="secondary"
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <MaterialIcon name={busy ? "autorenew" : "note_add"} size={18} className={busy ? "animate-spin" : ""} />
            {busy ? "Layering…" : "Add Amendment"}
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
        </div>
      </div>

      {state.kind === "uploading" && (
        <p className="mt-3 text-xs font-semibold text-blue-dark inline-flex items-center gap-1.5">
          <MaterialIcon name="autorenew" size={14} className="animate-spin" />
          Analyzing {state.fileName} and layering its changes…
        </p>
      )}
      {state.kind === "done" && (
        <p className="mt-3 text-xs font-semibold text-green-dark inline-flex items-center gap-1.5">
          <MaterialIcon name="check_circle" size={14} />
          {state.message}
        </p>
      )}
      {state.kind === "error" && (
        <p className="mt-3 text-xs font-semibold text-orange-dark inline-flex items-center gap-1.5">
          <MaterialIcon name="error" size={14} />
          {state.message}
        </p>
      )}

      {/* Timeline of source documents */}
      <ol className="mt-5 space-y-3">
        {sources.map((s) => (
          <li key={s.id} className="flex items-start gap-3">
            <div
              className={[
                "mt-0.5 w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                s.role === "base"
                  ? "bg-blue-lightest/25 text-blue-dark"
                  : "bg-green-lightest/25 text-green-dark",
              ].join(" ")}
            >
              <MaterialIcon name={s.role === "base" ? "description" : "layers"} size={18} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="text-sm font-semibold text-dark-neutral">
                  {s.role === "base" ? "Base document" : `Amendment ${s.ordinal ?? ""}`.trim()}
                </span>
                {s.effectiveDate && (
                  <span className="text-[11px] font-semibold text-blue-medium bg-blue-lightest/20 px-1.5 py-0.5 rounded">
                    Effective {s.effectiveDate}
                  </span>
                )}
              </div>
              <div className="text-xs text-muted-neutral truncate" title={s.fileName}>
                {s.fileName} · {s.fileType.toUpperCase()} · added {formatDate(s.uploadedAt)}
              </div>
              {s.changeSummary && (
                <div className="text-xs text-dark-neutral mt-0.5">{s.changeSummary}</div>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
