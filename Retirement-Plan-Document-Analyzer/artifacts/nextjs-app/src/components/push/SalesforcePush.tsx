// Screen 4 — Salesforce Push.
// Pre-push: mapping table + summary; on confirm, fakes a push with a brief
// progress state then renders the success view. No real CRM call is made.
"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, LinkButton } from "../ui/Button";
import { MaterialIcon } from "../ui/MaterialIcon";
import { EyebrowLabel } from "../ui/EyebrowLabel";
import {
  buildMappingGroups,
  buildSalesforceTarget,
  summarizeMapping,
  type MappingGroup,
  type SalesforceTarget,
} from "@/lib/salesforcePush";
import type { PlanDocument } from "@/lib/types";

type PushState = "review" | "pushing" | "success";

export function SalesforcePush({ doc }: { doc: PlanDocument }) {
  const target = buildSalesforceTarget(doc);
  const groups = buildMappingGroups(doc, target);
  const summary = summarizeMapping(groups);

  const [state, setState] = useState<PushState>("review");
  const [pushedAt, setPushedAt] = useState<string | null>(null);

  function handlePush() {
    // STUB: real implementation would POST each mapped field to a Salesforce
    // upsert endpoint and surface per-field success/failure. Here we just
    // simulate a short "pushing" delay.
    setState("pushing");
    setTimeout(() => {
      setPushedAt(new Date().toLocaleString());
      setState("success");
    }, 1400);
  }

  return (
    <div className="space-y-6">
      <PrototypeBanner />
      <Breadcrumb doc={doc} />

      {state === "success" ? (
        <SuccessView
          doc={doc}
          target={target}
          summary={summary}
          pushedAt={pushedAt!}
        />
      ) : (
        <ReviewView
          doc={doc}
          target={target}
          groups={groups}
          summary={summary}
          pushing={state === "pushing"}
          onPush={handlePush}
        />
      )}
    </div>
  );
}

// ── Sub-views ───────────────────────────────────────────────────────────────

function PrototypeBanner() {
  return (
    <div
      className="rounded-lg border border-yellow-lightest/60 bg-yellow-lightest/15 px-4 py-2.5 text-xs text-dark-neutral flex items-start gap-2"
      role="note"
    >
      <MaterialIcon name="info" size={16} className="text-yellow-dark mt-0.5" />
      <span>
        <span className="font-semibold text-yellow-dark uppercase tracking-wider mr-1">
          Prototype only —
        </span>
        Salesforce account/plan IDs and existing-value comparisons are
        synthesized from the document. No real Salesforce API call is made.
      </span>
    </div>
  );
}

function Breadcrumb({ doc }: { doc: PlanDocument }) {
  return (
    <nav className="text-sm flex items-center gap-2 text-muted-neutral flex-wrap">
      <Link href="/" className="hover:text-blue-dark inline-flex items-center gap-1">
        <MaterialIcon name="arrow_back" size={16} />
        Analyze
      </Link>
      <span aria-hidden>/</span>
      <Link
        href={`/documents/${doc.id}`}
        className="hover:text-blue-dark truncate max-w-[280px]"
      >
        {doc.fileName}
      </Link>
      <span aria-hidden>/</span>
      <span className="text-dark-neutral font-semibold">Push to Salesforce</span>
    </nav>
  );
}

function ReviewView({
  doc,
  target,
  groups,
  summary,
  pushing,
  onPush,
}: {
  doc: PlanDocument;
  target: SalesforceTarget;
  groups: MappingGroup[];
  summary: ReturnType<typeof summarizeMapping>;
  pushing: boolean;
  onPush: () => void;
}) {
  return (
    <>
      {/* Header / target */}
      <header className="rounded-xl bg-off-white border border-warm-white shadow-sm p-6 sm:p-8">
        <EyebrowLabel>
          <span className="text-blue-light">CRM Sync</span>
        </EyebrowLabel>
        <h1 className="mt-1 text-3xl sm:text-4xl font-semibold text-dark-neutral">
          Push to Salesforce
        </h1>
        <p className="mt-2 text-sm text-muted-neutral max-w-2xl">
          Review the field mapping below, then confirm to write the extracted
          plan-design data to the Salesforce <strong>Plan</strong> record on
          this client&apos;s Account.
        </p>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-4">
          <TargetCard
            icon="business_center"
            label="Salesforce Account"
            primary={target.accountName}
            secondary={target.accountId}
            badge={{ text: "Existing", tone: "blue" }}
          />
          <TargetCard
            icon="description"
            label="Plan Record"
            primary={target.planRecordExists ? "401(k) Plan" : "401(k) Plan (new)"}
            secondary={target.planRecordId}
            badge={
              target.planRecordExists
                ? { text: "Will Update", tone: "yellow" }
                : { text: "Will Create", tone: "green" }
            }
          />
        </div>

        <dl className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <SummaryStat
            icon="checklist"
            label="Total Fields"
            value={summary.total}
            accent="bg-blue-lightest/15 text-blue-dark"
          />
          <SummaryStat
            icon="add_circle"
            label="New"
            value={summary.created}
            accent="bg-green-lightest/25 text-green-dark"
          />
          <SummaryStat
            icon="edit"
            label="Updated"
            value={summary.updated}
            accent="bg-yellow-lightest/30 text-yellow-dark"
          />
          <SummaryStat
            icon="check"
            label="Unchanged"
            value={summary.unchanged}
            accent="bg-warm-white text-muted-neutral"
          />
        </dl>

        <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
          <LinkButton href={`/documents/${doc.id}`} variant="tertiary">
            <MaterialIcon name="edit" size={16} />
            Back to Edit
          </LinkButton>
          <Button
            variant="primary"
            type="button"
            onClick={onPush}
            disabled={pushing}
          >
            {pushing ? (
              <>
                <MaterialIcon name="autorenew" size={18} className="animate-spin" />
                Pushing…
              </>
            ) : (
              <>
                <MaterialIcon name="cloud_upload" size={18} />
                Confirm & Push to Salesforce
              </>
            )}
          </Button>
        </div>
      </header>

      {/* Mapping by category */}
      <div className="space-y-4">
        {groups.map((g) => (
          <CategoryMapping key={g.category} group={g} />
        ))}
      </div>

      <FooterLegend />
    </>
  );
}

function CategoryMapping({ group }: { group: MappingGroup }) {
  return (
    <section className="rounded-xl bg-off-white border border-warm-white shadow-sm overflow-hidden">
      <header className="px-6 py-4 border-b border-warm-white flex items-center justify-between gap-4">
        <h2 className="text-base font-semibold text-dark-neutral">{group.category}</h2>
        <span className="text-xs text-muted-neutral">
          {group.rows.length} field{group.rows.length === 1 ? "" : "s"}
        </span>
      </header>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-warm-white/60 text-[11px] uppercase tracking-wider text-muted-neutral">
            <tr>
              <th className="text-left font-semibold px-6 py-2 w-[26%]">Field</th>
              <th className="text-left font-semibold px-6 py-2 w-[32%]">Salesforce Mapping</th>
              <th className="text-left font-semibold px-6 py-2">Value</th>
              <th className="text-left font-semibold px-6 py-2 w-[120px]">Action</th>
            </tr>
          </thead>
          <tbody>
            {group.rows.map((row) => (
              <tr
                key={row.field.salesforceField}
                className="border-t border-warm-white align-top"
              >
                <td className="px-6 py-3 text-dark-neutral font-semibold">
                  {row.field.label}
                </td>
                <td className="px-6 py-3 text-[12px] font-mono text-muted-neutral break-all">
                  {row.field.salesforceField}
                </td>
                <td className="px-6 py-3 text-dark-neutral">
                  {row.status === "updated" && row.previousValue ? (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="line-through text-muted-neutral">
                        {row.previousValue}
                      </span>
                      <MaterialIcon
                        name="arrow_forward"
                        size={14}
                        className="text-muted-neutral"
                      />
                      <span className="font-semibold">{row.newValue}</span>
                    </div>
                  ) : (
                    row.newValue
                  )}
                </td>
                <td className="px-6 py-3">
                  <ActionPill status={row.status} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ActionPill({ status }: { status: "new" | "updated" | "unchanged" }) {
  const map = {
    new: { label: "Create", bg: "bg-green-lightest/25", text: "text-green-dark", icon: "add" },
    updated: {
      label: "Update",
      bg: "bg-yellow-lightest/30",
      text: "text-yellow-dark",
      icon: "edit",
    },
    unchanged: {
      label: "No Change",
      bg: "bg-warm-white",
      text: "text-muted-neutral",
      icon: "remove",
    },
  } as const;
  const s = map[status];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${s.bg} ${s.text}`}
    >
      <MaterialIcon name={s.icon} size={12} />
      {s.label}
    </span>
  );
}

function TargetCard({
  icon,
  label,
  primary,
  secondary,
  badge,
}: {
  icon: string;
  label: string;
  primary: string;
  secondary: string;
  badge: { text: string; tone: "blue" | "green" | "yellow" };
}) {
  const toneMap = {
    blue: "bg-blue-lightest/20 text-blue-dark",
    green: "bg-green-lightest/25 text-green-dark",
    yellow: "bg-yellow-lightest/30 text-yellow-dark",
  };
  return (
    <div className="rounded-lg border border-warm-white bg-warm-white/40 p-4 flex items-start gap-3">
      <div className="w-10 h-10 rounded-md bg-blue-lightest/15 text-blue-dark flex items-center justify-center shrink-0">
        <MaterialIcon name={icon} size={22} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-neutral">
          {label}
        </div>
        <div className="text-base font-semibold text-dark-neutral truncate">
          {primary}
        </div>
        <div className="text-[11px] font-mono text-muted-neutral truncate">
          {secondary}
        </div>
      </div>
      <span
        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap ${toneMap[badge.tone]}`}
      >
        {badge.text}
      </span>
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

function FooterLegend() {
  return (
    <div className="rounded-lg bg-warm-white/60 p-4 text-xs text-muted-neutral flex flex-wrap items-center gap-x-6 gap-y-2">
      <span className="font-semibold uppercase tracking-wider text-dark-neutral">Legend</span>
      <ActionPill status="new" />
      <span>Field will be created on the Plan record.</span>
      <ActionPill status="updated" />
      <span>Existing value differs and will be overwritten.</span>
      <ActionPill status="unchanged" />
      <span>Existing value matches; nothing to write.</span>
    </div>
  );
}

function SuccessView({
  doc,
  target,
  summary,
  pushedAt,
}: {
  doc: PlanDocument;
  target: SalesforceTarget;
  summary: ReturnType<typeof summarizeMapping>;
  pushedAt: string;
}) {
  const written = summary.created + summary.updated;
  return (
    <div className="rounded-xl bg-off-white border border-warm-white shadow-sm p-8 sm:p-12">
      <div className="flex items-start gap-4">
        <div className="w-14 h-14 rounded-full bg-green-lightest/30 text-green-dark flex items-center justify-center shrink-0">
          <MaterialIcon name="cloud_done" size={28} />
        </div>
        <div className="flex-1">
          <EyebrowLabel>
            <span className="text-green-dark">Push Complete (Mock)</span>
          </EyebrowLabel>
          <h1 className="mt-1 text-2xl sm:text-3xl font-semibold text-dark-neutral">
            {written} field{written === 1 ? "" : "s"} written to Salesforce
          </h1>
          <p className="mt-2 text-sm text-muted-neutral max-w-xl">
            In production this would create or update the Plan record on the
            Account in Salesforce. For the prototype no real API call was made
            — these IDs and timestamps are local.
          </p>
        </div>
      </div>

      <dl className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <SummaryStat
          icon="add_circle"
          label="Created"
          value={summary.created}
          accent="bg-green-lightest/25 text-green-dark"
        />
        <SummaryStat
          icon="edit"
          label="Updated"
          value={summary.updated}
          accent="bg-yellow-lightest/30 text-yellow-dark"
        />
        <SummaryStat
          icon="check"
          label="Unchanged"
          value={summary.unchanged}
          accent="bg-warm-white text-muted-neutral"
        />
        <SummaryStat
          icon="cancel"
          label="Failed"
          value={0}
          accent="bg-orange-lightest/25 text-orange-dark"
        />
      </dl>

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
        <RecordRow icon="business_center" label="Account" name={target.accountName} id={target.accountId} />
        <RecordRow icon="description" label="Plan Record" name="401(k) Plan" id={target.planRecordId} />
      </div>

      <div className="mt-6 text-xs text-muted-neutral">
        Pushed {pushedAt} by Jordan Avery
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-end gap-3">
        <LinkButton href={`/documents/${doc.id}`} variant="tertiary">
          <MaterialIcon name="edit" size={16} />
          Back to Document
        </LinkButton>
        {/* STUB: Salesforce link is non-functional; disabled with explanation. */}
        <button
          type="button"
          disabled
          title="Salesforce deep-link is not wired in the prototype"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-dark/40 text-off-white text-sm font-semibold cursor-not-allowed"
        >
          <MaterialIcon name="open_in_new" size={16} />
          View in Salesforce
        </button>
      </div>
    </div>
  );
}

function RecordRow({
  icon,
  label,
  name,
  id,
}: {
  icon: string;
  label: string;
  name: string;
  id: string;
}) {
  return (
    <div className="rounded-lg border border-warm-white bg-warm-white/40 p-4 flex items-start gap-3">
      <div className="w-9 h-9 rounded-md bg-blue-lightest/15 text-blue-dark flex items-center justify-center shrink-0">
        <MaterialIcon name={icon} size={18} />
      </div>
      <div className="min-w-0">
        <div className="text-[11px] uppercase tracking-wider font-semibold text-muted-neutral">
          {label}
        </div>
        <div className="text-sm font-semibold text-dark-neutral truncate">{name}</div>
        <div className="text-[11px] font-mono text-muted-neutral truncate">{id}</div>
      </div>
    </div>
  );
}
