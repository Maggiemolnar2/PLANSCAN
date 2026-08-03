// Pill that surfaces the AI extraction confidence level for a single field.
import { MaterialIcon } from "../ui/MaterialIcon";
import type { ConfidenceLevel } from "@/lib/types";

const styles: Record<
  ConfidenceLevel,
  { bg: string; text: string; icon: string; label: string }
> = {
  high: {
    bg: "bg-green-lightest/25",
    text: "text-green-dark",
    icon: "verified",
    label: "High Confidence",
  },
  medium: {
    bg: "bg-yellow-lightest/30",
    text: "text-yellow-dark",
    icon: "rule",
    label: "Medium Confidence",
  },
  low: {
    bg: "bg-orange-lightest/25",
    text: "text-orange-dark",
    icon: "warning",
    label: "Low Confidence",
  },
};

export function ConfidenceBadge({
  level,
  short = false,
}: {
  level: ConfidenceLevel;
  short?: boolean;
}) {
  const s = styles[level];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${s.bg} ${s.text}`}
      title={s.label}
    >
      <MaterialIcon name={s.icon} size={12} />
      {short ? level[0].toUpperCase() + level.slice(1) : s.label}
    </span>
  );
}
