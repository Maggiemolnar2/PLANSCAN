// A category section on the Extraction Review screen: a header with an icon
// and edit count, followed by all editable fields in that category.
import { MaterialIcon } from "../ui/MaterialIcon";
import { EyebrowLabel } from "../ui/EyebrowLabel";
import type { FieldCategory, PlanField } from "@/lib/types";
import { EditableField } from "./EditableField";

const CATEGORY_META: Record<
  FieldCategory,
  { icon: string; accent: string; description: string }
> = {
  "Plan Identity": {
    icon: "badge",
    accent: "bg-blue-lightest/20 text-blue-dark",
    description: "Plan provider, effective dates, and identifiers.",
  },
  Eligibility: {
    icon: "person_check",
    accent: "bg-green-lightest/25 text-green-dark",
    description: "Who can participate, when they enter, and exclusions.",
  },
  Contributions: {
    icon: "savings",
    accent: "bg-yellow-lightest/30 text-yellow-dark",
    description: "Match formulas, profit sharing, auto-enroll, and deferral rules.",
  },
  Vesting: {
    icon: "schedule",
    accent: "bg-blue-lightest/20 text-blue-medium",
    description: "Vesting schedules and forfeiture handling.",
  },
  Compensation: {
    icon: "payments",
    accent: "bg-orange-lightest/20 text-orange-dark",
    description: "What counts as compensation for plan purposes.",
  },
  "Testing & Compliance": {
    icon: "fact_check",
    accent: "bg-blue-lightest/20 text-blue-light",
    description: "Nondiscrimination testing methodology.",
  },
  Distributions: {
    icon: "logout",
    accent: "bg-orange-lightest/25 text-orange-dark",
    description: "Retirement ages, withdrawals, loans, and force-outs.",
  },
  Recordkeeping: {
    icon: "dns",
    accent: "bg-warm-white text-muted-neutral",
    description: "Default investments and recordkeeper contact.",
  },
};

interface Props {
  docId: string;
  category: FieldCategory;
  fields: PlanField[];
  values: Record<string, string>;
  editedKeys: Set<string>;
  onFieldChange: (key: string, value: string) => void;
  onFieldReset: (key: string) => void;
}

export function FieldGroup({
  docId,
  category,
  fields,
  values,
  editedKeys,
  onFieldChange,
  onFieldReset,
}: Props) {
  const meta = CATEGORY_META[category];
  const editedCount = fields.filter((f) => editedKeys.has(f.salesforceField)).length;
  const lowConfCount = fields.filter((f) => f.confidence === "low").length;

  return (
    <section
      id={`category-${category.replace(/\s|&/g, "-").toLowerCase()}`}
      className="rounded-xl bg-off-white border border-warm-white shadow-sm scroll-mt-24"
    >
      <header className="flex items-start gap-4 p-6 border-b border-warm-white">
        <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${meta.accent}`}>
          <MaterialIcon name={meta.icon} size={26} />
        </div>
        <div className="flex-1">
          <EyebrowLabel>Category</EyebrowLabel>
          <h2 className="mt-1 text-xl font-semibold text-dark-neutral">{category}</h2>
          <p className="text-sm text-muted-neutral mt-0.5">{meta.description}</p>
        </div>
        <div className="hidden sm:flex flex-col items-end gap-1 text-xs text-muted-neutral">
          <span>{fields.length} fields</span>
          {lowConfCount > 0 && (
            <span className="text-orange-dark font-semibold">{lowConfCount} low confidence</span>
          )}
          {editedCount > 0 && (
            <span className="text-blue-dark font-semibold">{editedCount} edited</span>
          )}
        </div>
      </header>

      <div className="px-6">
        {fields.map((field) => (
          <EditableField
            key={field.salesforceField}
            docId={docId}
            field={field}
            value={values[field.salesforceField] ?? field.value}
            edited={editedKeys.has(field.salesforceField)}
            onChange={(v) => onFieldChange(field.salesforceField, v)}
            onReset={() => onFieldReset(field.salesforceField)}
          />
        ))}
      </div>
    </section>
  );
}
