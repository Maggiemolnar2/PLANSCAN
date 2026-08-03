// The branded one-pager itself — what the client would see in PDF/email.
// Pure presentational; no actions, no state. Wrapped by ClientReviewPreview.
import { MaterialIcon } from "../ui/MaterialIcon";
import { Logo } from "../Logo";
import type { PlanDocument } from "@/lib/types";
import type { ClientReviewSection } from "@/lib/clientReview";

function formatLongDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

interface Props {
  doc: PlanDocument;
  sections: ClientReviewSection[];
  preparedBy: { name: string; role: string };
}

export function ClientReviewDocument({ doc, sections, preparedBy }: Props) {
  return (
    <article
      className="relative bg-off-white rounded-xl shadow-md border border-warm-white overflow-hidden"
      aria-label="Client review document preview"
    >
      {/* Brand bar */}
      <div className="h-2 bg-gradient-to-r from-blue-dark via-blue-light to-green-lightest" />

      {/* Document header */}
      <header className="px-10 pt-10 pb-8 border-b border-warm-white">
        <div className="flex items-start justify-between gap-6">
          <Logo />
          <div className="text-right text-xs text-muted-neutral leading-snug">
            <div className="uppercase tracking-[0.14em] font-semibold text-blue-dark">
              Plan Highlights
            </div>
            <div>Prepared {formatLongDate(new Date().toISOString())}</div>
          </div>
        </div>

        <div className="mt-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-orange-dark">
            Prepared For
          </p>
          <h1 className="mt-1 text-4xl font-semibold text-dark-neutral">
            {doc.clientName}
          </h1>
          <p className="mt-3 text-sm text-muted-neutral max-w-2xl">
            A clear summary of your 401(k) retirement plan — what it offers, how
            to participate, and how it helps your team save for the future.
          </p>
        </div>
      </header>

      {/* Sections */}
      <div className="px-10 py-8 space-y-8">
        {sections.map((section) => (
          <section key={section.id} aria-labelledby={`s-${section.id}`}>
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-lightest/15 text-blue-dark flex items-center justify-center shrink-0">
                <MaterialIcon name={section.icon} size={22} />
              </div>
              <div>
                <h2
                  id={`s-${section.id}`}
                  className="text-lg font-semibold text-dark-neutral"
                >
                  {section.title}
                </h2>
                <p className="text-sm text-muted-neutral mt-0.5 max-w-2xl">
                  {section.intro}
                </p>
              </div>
            </div>

            <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 ml-13 sm:ml-13 pl-13">
              {section.rows.map((row) => (
                <div
                  key={row.label}
                  className="flex flex-col py-2 border-b border-warm-white/80 last:border-b-0 sm:[&:nth-last-child(2)]:border-b-0"
                >
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-muted-neutral">
                    {row.label}
                  </dt>
                  <dd className="text-sm text-dark-neutral mt-0.5">{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>

      {/* Footer */}
      <footer className="px-10 py-6 border-t border-warm-white bg-warm-white/40">
        <div className="flex flex-wrap items-end justify-between gap-4 text-xs text-muted-neutral">
          <div>
            <p className="font-semibold text-dark-neutral">
              Prepared by {preparedBy.name}
            </p>
            <p>{preparedBy.role} · OneDigital</p>
          </div>
          <p className="max-w-md text-right">
            This summary is provided for informational purposes and does not
            replace the official Plan Document or Summary Plan Description,
            which govern in all cases.
          </p>
        </div>
      </footer>
    </article>
  );
}
