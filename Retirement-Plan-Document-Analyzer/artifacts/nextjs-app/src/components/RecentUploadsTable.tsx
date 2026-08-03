// Sortable, paginated table of recently analyzed plan documents.
// Pure front-end: renders MOCK_DOCUMENTS. "View" links to placeholder doc page.
"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { PlanDocument, ExtractionStatus } from "@/lib/types";
import { StatusBadge } from "./ui/Badge";
import { MaterialIcon } from "./ui/MaterialIcon";

const STATUS_ACCENT: Record<ExtractionStatus, string> = {
  queued: "border-l-muted-neutral",
  processing: "border-l-yellow-lightest",
  ready: "border-l-green-lightest",
  "needs-review": "border-l-orange-lightest",
  error: "border-l-orange-dark",
};

const FILE_ICON: Record<PlanDocument["fileType"], { name: string; color: string }> = {
  pdf: { name: "picture_as_pdf", color: "text-orange-dark" },
  docx: { name: "description", color: "text-blue-light" },
};

type SortKey = "fileName" | "clientName" | "uploadedAt" | "uploadedBy" | "status";
type SortDir = "asc" | "desc";

const PAGE_SIZE = 25;

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function RecentUploadsTable({ documents }: { documents: PlanDocument[] }) {
  const [sortKey, setSortKey] = useState<SortKey>("uploadedAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);

  const sorted = useMemo(() => {
    const copy = [...documents];
    copy.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
    return copy;
  }, [documents, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const pageStart = (page - 1) * PAGE_SIZE;
  const visible = sorted.slice(pageStart, pageStart + PAGE_SIZE);

  function toggleSort(key: SortKey) {
    if (key === sortKey) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  if (documents.length === 0) {
    return (
      <div className="rounded-lg border border-warm-white bg-off-white p-12 text-center">
        <div className="text-base font-semibold text-dark-neutral">
          No Documents Yet
        </div>
        <p className="mt-2 text-sm text-muted-neutral max-w-sm mx-auto">
          Uploaded plan documents will appear here once they finish processing.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-warm-white bg-off-white overflow-hidden shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-warm-white/60 text-dark-neutral">
            <tr>
              <Th label="Document" sortKey="fileName" current={sortKey} dir={sortDir} onSort={toggleSort} />
              <Th label="Client" sortKey="clientName" current={sortKey} dir={sortDir} onSort={toggleSort} />
              <Th label="Uploaded" sortKey="uploadedAt" current={sortKey} dir={sortDir} onSort={toggleSort} />
              <Th label="Uploaded By" sortKey="uploadedBy" current={sortKey} dir={sortDir} onSort={toggleSort} />
              <Th label="Status" sortKey="status" current={sortKey} dir={sortDir} onSort={toggleSort} />
              <th className="text-right px-6 py-3 font-semibold">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-warm-white">
            {visible.map((doc) => {
              const fileIcon = FILE_ICON[doc.fileType];
              return (
                <tr
                  key={doc.id}
                  className={`hover:bg-warm-white/40 transition-colors border-l-4 ${STATUS_ACCENT[doc.status]}`}
                >
                  <td className="px-6 py-4">
                    <div className="flex items-start gap-3">
                      <MaterialIcon
                        name={fileIcon.name}
                        size={22}
                        className={fileIcon.color}
                      />
                      <div>
                        <div className="font-semibold text-dark-neutral">
                          {doc.fileName}
                        </div>
                        <div className="text-xs text-muted-neutral uppercase tracking-wider mt-0.5">
                          {doc.fileType} · {doc.fileSizeMb.toFixed(1)} MB
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-dark-neutral">{doc.clientName}</td>
                  <td className="px-6 py-4 text-dark-neutral">
                    {formatDate(doc.uploadedAt)}
                  </td>
                  <td className="px-6 py-4 text-dark-neutral">{doc.uploadedBy}</td>
                  <td className="px-6 py-4">
                    <StatusBadge status={doc.status} />
                  </td>
                  <td className="px-6 py-4 text-right">
                    <Link
                      href={`/documents/${doc.id}`}
                      className="text-blue-dark font-semibold hover:underline inline-flex items-center gap-1"
                    >
                      View
                      <MaterialIcon name="arrow_forward" size={16} />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between px-6 py-3 bg-warm-white/30 text-xs text-muted-neutral">
        <span>
          Showing {pageStart + 1}–{Math.min(pageStart + PAGE_SIZE, sorted.length)} of {sorted.length}
        </span>
        <div className="flex items-center gap-2">
          <button
            className="px-3 py-1 rounded border border-muted-neutral/30 disabled:opacity-40 hover:bg-warm-white"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            className="px-3 py-1 rounded border border-muted-neutral/30 disabled:opacity-40 hover:bg-warm-white"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}

function Th({
  label,
  sortKey,
  current,
  dir,
  onSort,
}: {
  label: string;
  sortKey: SortKey;
  current: SortKey;
  dir: SortDir;
  onSort: (key: SortKey) => void;
}) {
  const active = sortKey === current;
  return (
    <th className="text-left px-6 py-3 font-semibold">
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="inline-flex items-center gap-1 hover:text-blue-dark"
      >
        {label}
        <span className="text-xs text-muted-neutral" aria-hidden>
          {active ? (dir === "asc" ? "▲" : "▼") : "↕"}
        </span>
      </button>
    </th>
  );
}
