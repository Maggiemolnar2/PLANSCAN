// Document Library — a searchable, status-filterable browse of every analyzed
// plan document. The home page shows "recent uploads"; this is the full archive.
// Reuses RecentUploadsTable for the sortable/paginated table itself.
"use client";

import { useMemo, useState } from "react";
import type { ExtractionStatus, PlanDocument } from "@/lib/types";
import { RecentUploadsTable } from "../RecentUploadsTable";
import { MaterialIcon } from "../ui/MaterialIcon";

const STATUS_OPTIONS: { value: ExtractionStatus | "all"; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "ready", label: "Ready" },
  { value: "needs-review", label: "Needs review" },
  { value: "processing", label: "Processing" },
  { value: "queued", label: "Queued" },
  { value: "error", label: "Error" },
];

export function DocumentLibrary({ documents }: { documents: PlanDocument[] }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ExtractionStatus | "all">("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents.filter((d) => {
      if (status !== "all" && d.status !== status) return false;
      if (
        q &&
        !d.fileName.toLowerCase().includes(q) &&
        !d.clientName.toLowerCase().includes(q) &&
        !d.uploadedBy.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [documents, query, status]);

  const hasFilter = query.trim() !== "" || status !== "all";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <label className="md:col-span-7 relative">
          <span className="sr-only">Search documents</span>
          <MaterialIcon
            name="search"
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-neutral pointer-events-none"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by document, client, or uploader…"
            className="w-full h-10 pl-9 pr-3 rounded-md border border-warm-white bg-off-white text-sm text-dark-neutral placeholder-muted-neutral focus:outline-none focus:ring-2 focus:ring-blue-dark focus:border-transparent"
          />
        </label>

        <label className="md:col-span-4">
          <span className="sr-only">Filter by status</span>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ExtractionStatus | "all")}
            className="w-full h-10 px-3 rounded-md border border-warm-white bg-off-white text-sm text-dark-neutral focus:outline-none focus:ring-2 focus:ring-blue-dark focus:border-transparent"
            aria-label="Filter by status"
          >
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>

        <div className="md:col-span-1 flex md:justify-end">
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setStatus("all");
            }}
            disabled={!hasFilter}
            className="h-10 px-3 rounded-md text-sm font-semibold text-blue-dark hover:bg-warm-white disabled:text-muted-neutral disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-dark focus-visible:ring-offset-2 focus-visible:ring-offset-off-white"
          >
            Clear
          </button>
        </div>
      </div>

      <p className="text-xs text-muted-neutral">
        Showing {filtered.length} of {documents.length} document
        {documents.length === 1 ? "" : "s"}.
      </p>

      <RecentUploadsTable documents={filtered} />
    </div>
  );
}
