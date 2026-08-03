// Screen 5 — Audit Log.
// Read-only chronological list of every action taken on every document, with
// filters for action type, user, and a free-text search over file/client name.
"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { MaterialIcon } from "../ui/MaterialIcon";
import { EyebrowLabel } from "../ui/EyebrowLabel";
import {
  ACTION_META,
  uniqueUsers,
  type AuditAction,
  type AuditEntry,
} from "@/lib/auditLog";

const ACTION_OPTIONS: { value: AuditAction | "all"; label: string }[] = [
  { value: "all", label: "All actions" },
  { value: "uploaded", label: "Uploaded" },
  { value: "processing-started", label: "Processing started" },
  { value: "extraction-completed", label: "Extraction completed" },
  { value: "extraction-failed", label: "Extraction failed" },
  { value: "fields-edited", label: "Fields edited" },
  { value: "review-generated", label: "Review generated" },
  { value: "review-sent", label: "Review sent" },
  { value: "salesforce-pushed", label: "Pushed to Salesforce" },
];

export function AuditLog({ entries }: { entries: AuditEntry[] }) {
  const users = useMemo(() => uniqueUsers(entries), [entries]);
  const [actionFilter, setActionFilter] = useState<AuditAction | "all">("all");
  const [userFilter, setUserFilter] = useState<string>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return entries.filter((e) => {
      if (actionFilter !== "all" && e.action !== actionFilter) return false;
      if (userFilter !== "all" && e.user !== userFilter) return false;
      if (
        q &&
        !e.fileName.toLowerCase().includes(q) &&
        !e.clientName.toLowerCase().includes(q) &&
        !e.detail.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [entries, actionFilter, userFilter, query]);

  const grouped = useMemo(() => groupByDay(filtered), [filtered]);

  return (
    <div className="space-y-6">
      <PrototypeBanner />
      <Header total={entries.length} shown={filtered.length} />

      <div className="rounded-xl bg-off-white border border-warm-white shadow-sm">
        <Filters
          users={users}
          query={query}
          actionFilter={actionFilter}
          userFilter={userFilter}
          onQuery={setQuery}
          onAction={setActionFilter}
          onUser={setUserFilter}
          onClear={() => {
            setActionFilter("all");
            setUserFilter("all");
            setQuery("");
          }}
        />

        {filtered.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="divide-y divide-warm-white">
            {grouped.map((group) => (
              <DayGroup key={group.day} day={group.day} entries={group.items} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Sub-components ──────────────────────────────────────────────────────────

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
        Audit entries are synthesized from the mock document set; in production
        every event would be written to an append-only audit table.
      </span>
    </div>
  );
}

function Header({ total, shown }: { total: number; shown: number }) {
  return (
    <header>
      <EyebrowLabel>
        <span className="text-blue-light">Compliance</span>
      </EyebrowLabel>
      <h1 className="mt-1 text-3xl sm:text-4xl font-semibold text-dark-neutral">
        Audit Log
      </h1>
      <p className="mt-2 text-sm text-muted-neutral max-w-2xl">
        A read-only record of every action taken across plan documents — uploads,
        extractions, edits, client reviews, and Salesforce pushes. Use the
        filters to scope the view.
        <span className="ml-2 text-muted-neutral/70">
          Showing {shown} of {total} entries.
        </span>
      </p>
    </header>
  );
}

function Filters({
  users,
  query,
  actionFilter,
  userFilter,
  onQuery,
  onAction,
  onUser,
  onClear,
}: {
  users: string[];
  query: string;
  actionFilter: AuditAction | "all";
  userFilter: string;
  onQuery: (v: string) => void;
  onAction: (v: AuditAction | "all") => void;
  onUser: (v: string) => void;
  onClear: () => void;
}) {
  const hasFilter =
    actionFilter !== "all" || userFilter !== "all" || query.trim() !== "";
  return (
    <div className="p-4 sm:p-5 border-b border-warm-white grid grid-cols-1 md:grid-cols-12 gap-3">
      <label className="md:col-span-5 relative">
        <span className="sr-only">Search audit entries</span>
        <MaterialIcon
          name="search"
          size={18}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-neutral pointer-events-none"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="Search by file, client, or detail…"
          className="w-full h-10 pl-9 pr-3 rounded-md border border-warm-white bg-off-white text-sm text-dark-neutral placeholder-muted-neutral focus:outline-none focus:ring-2 focus:ring-blue-dark focus:border-transparent"
        />
      </label>

      <label className="md:col-span-3">
        <span className="sr-only">Filter by action</span>
        <select
          value={actionFilter}
          onChange={(e) => onAction(e.target.value as AuditAction | "all")}
          className="w-full h-10 px-3 rounded-md border border-warm-white bg-off-white text-sm text-dark-neutral focus:outline-none focus:ring-2 focus:ring-blue-dark focus:border-transparent"
          aria-label="Filter by action"
        >
          {ACTION_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <label className="md:col-span-3">
        <span className="sr-only">Filter by user</span>
        <select
          value={userFilter}
          onChange={(e) => onUser(e.target.value)}
          className="w-full h-10 px-3 rounded-md border border-warm-white bg-off-white text-sm text-dark-neutral focus:outline-none focus:ring-2 focus:ring-blue-dark focus:border-transparent"
          aria-label="Filter by user"
        >
          <option value="all">All users</option>
          {users.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </label>

      <div className="md:col-span-1 flex md:justify-end">
        <button
          type="button"
          onClick={onClear}
          disabled={!hasFilter}
          className="h-10 px-3 rounded-md text-sm font-semibold text-blue-dark hover:bg-warm-white disabled:text-muted-neutral disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-dark focus-visible:ring-offset-2 focus-visible:ring-offset-off-white"
        >
          Clear
        </button>
      </div>
    </div>
  );
}

interface DayGroupProps {
  day: string;
  entries: AuditEntry[];
}

function DayGroup({ day, entries }: DayGroupProps) {
  return (
    <section>
      <div className="px-6 py-2 bg-warm-white/40 text-[11px] uppercase tracking-wider font-semibold text-muted-neutral sticky top-0">
        {day}
      </div>
      <ol className="divide-y divide-warm-white">
        {entries.map((e) => (
          <EntryRow key={e.id} entry={e} />
        ))}
      </ol>
    </section>
  );
}

// Fallback for any action value not in ACTION_META (e.g. an entry written by a
// newer version of the app) so a single unknown row can't crash the whole log.
const FALLBACK_META = { label: "Activity", icon: "history", tone: "muted" } as const;

function EntryRow({ entry }: { entry: AuditEntry }) {
  const meta = ACTION_META[entry.action] ?? FALLBACK_META;
  const toneMap = {
    blue: "bg-blue-lightest/20 text-blue-dark",
    green: "bg-green-lightest/25 text-green-dark",
    yellow: "bg-yellow-lightest/30 text-yellow-dark",
    orange: "bg-orange-lightest/25 text-orange-dark",
    muted: "bg-warm-white text-muted-neutral",
  };
  return (
    <li className="px-6 py-4 flex items-start gap-4 hover:bg-warm-white/30 transition-colors">
      <div
        className={`w-9 h-9 rounded-md flex items-center justify-center shrink-0 ${toneMap[meta.tone]}`}
        aria-hidden
      >
        <MaterialIcon name={meta.icon} size={20} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <span className="text-sm font-semibold text-dark-neutral">
            {meta.label}
          </span>
          <span className="text-xs text-muted-neutral">
            on{" "}
            <Link
              href={`/documents/${entry.documentId}`}
              className="text-blue-dark hover:underline font-semibold rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-dark focus-visible:ring-offset-2 focus-visible:ring-offset-off-white"
            >
              {entry.fileName}
            </Link>{" "}
            · {entry.clientName}
          </span>
        </div>
        <div className="mt-1 text-sm text-dark-neutral break-words">
          {entry.detail}
        </div>
        <div className="mt-1 text-xs text-muted-neutral flex items-center gap-2 flex-wrap">
          <UserBadge name={entry.user} />
          <span aria-hidden>·</span>
          <time dateTime={entry.timestamp}>{formatTime(entry.timestamp)}</time>
        </div>
      </div>
    </li>
  );
}

function UserBadge({ name }: { name: string }) {
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="inline-flex items-center justify-center w-5 h-5 rounded-full text-[10px] font-semibold text-off-white"
        style={{
          background:
            "linear-gradient(135deg, var(--color-blue-medium) 0%, var(--color-blue-dark) 100%)",
        }}
        aria-hidden
      >
        {initials}
      </span>
      <span className="text-dark-neutral">{name}</span>
    </span>
  );
}

function EmptyState() {
  return (
    <div className="p-16 text-center">
      <div className="mx-auto w-12 h-12 rounded-full bg-warm-white text-muted-neutral flex items-center justify-center">
        <MaterialIcon name="filter_alt_off" size={24} />
      </div>
      <h2 className="mt-4 text-lg font-semibold text-dark-neutral">
        No matching audit entries
      </h2>
      <p className="mt-1 text-sm text-muted-neutral">
        Adjust the filters or clear them to see more activity.
      </p>
    </div>
  );
}

// ── Helpers ─────────────────────────────────────────────────────────────────

function groupByDay(entries: AuditEntry[]): { day: string; items: AuditEntry[] }[] {
  const groups: Record<string, AuditEntry[]> = {};
  for (const e of entries) {
    const day = formatDay(e.timestamp);
    (groups[day] ??= []).push(e);
  }
  return Object.entries(groups).map(([day, items]) => ({ day, items }));
}

// Locale + timezone are pinned so server and client render the same string
// (avoids hydration mismatches and keeps day grouping deterministic across
// machines).
const DAY_FMT = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "America/New_York",
});
const TIME_FMT = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/New_York",
});

function formatDay(iso: string): string {
  return DAY_FMT.format(new Date(iso));
}

function formatTime(iso: string): string {
  return TIME_FMT.format(new Date(iso)) + " ET";
}
