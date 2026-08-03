// Status pill used in tables and headers. Color follows the brand category
// palette and uses a small leading dot for at-a-glance scanning.
import * as React from "react";
import type { ExtractionStatus } from "@/lib/types";

const styleMap: Record<
  ExtractionStatus,
  { bg: string; text: string; dot: string; label: string }
> = {
  queued: {
    bg: "bg-warm-white",
    text: "text-muted-neutral",
    dot: "bg-muted-neutral",
    label: "Queued",
  },
  processing: {
    bg: "bg-yellow-lightest/30",
    text: "text-yellow-dark",
    dot: "bg-yellow-lightest",
    label: "Processing",
  },
  ready: {
    bg: "bg-green-lightest/25",
    text: "text-green-dark",
    dot: "bg-green-lightest",
    label: "Ready",
  },
  "needs-review": {
    bg: "bg-orange-lightest/25",
    text: "text-orange-dark",
    dot: "bg-orange-lightest",
    label: "Needs Review",
  },
  error: {
    bg: "bg-orange-lightest/40",
    text: "text-orange-deep",
    dot: "bg-orange-dark",
    label: "Error",
  },
};

export function StatusBadge({ status }: { status: ExtractionStatus }) {
  const s = styleMap[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${s.bg} ${s.text}`}
    >
      <span
        aria-hidden
        className={`inline-block w-1.5 h-1.5 rounded-full ${s.dot}`}
      />
      {s.label}
    </span>
  );
}
