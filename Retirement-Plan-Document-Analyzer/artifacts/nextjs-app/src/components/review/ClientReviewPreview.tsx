// Screen 3 — Client Review Preview.
// Wraps the branded ClientReviewDocument in an internal preview chrome with
// an action bar (Back to Edit, Download PDF, Send to Client).
"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, LinkButton } from "../ui/Button";
import { MaterialIcon } from "../ui/MaterialIcon";
import { ClientReviewDocument } from "./ClientReviewDocument";
import { SendToClientModal } from "./SendToClientModal";
import { buildClientReviewSections } from "@/lib/clientReview";
import { CURRENT_USER } from "@/lib/mockData";
import type { PlanDocument } from "@/lib/types";

export function ClientReviewPreview({ doc }: { doc: PlanDocument }) {
  const sections = buildClientReviewSections(doc);
  const [modalOpen, setModalOpen] = useState(false);

  function handleDownloadPdf() {
    // Uses the browser's print engine. Print CSS (globals.css @media print)
    // hides the app chrome so only the branded one-pager prints — the user can
    // choose "Save as PDF" to get a real, branded PDF file.
    window.print();
  }

  return (
    <div className="space-y-6">
      {/* Preview note */}
      <div
        className="no-print rounded-lg border border-blue-lightest/60 bg-blue-lightest/10 px-4 py-2.5 text-xs text-dark-neutral flex items-start gap-2"
        role="note"
      >
        <MaterialIcon name="info" size={16} className="text-blue-dark mt-0.5" />
        <span>
          <span className="font-semibold text-blue-dark uppercase tracking-wider mr-1">
            Internal preview —
          </span>
          use <span className="font-semibold">Download PDF</span> to save a branded
          PDF (via your browser&apos;s print dialog), or{" "}
          <span className="font-semibold">Send to Client</span> to email the
          highlights. The &ldquo;Internal Preview&rdquo; marks below are omitted
          from the PDF and email.
        </span>
      </div>

      {/* Breadcrumb */}
      <nav className="no-print text-sm flex items-center gap-2 text-muted-neutral flex-wrap">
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
        <span className="text-dark-neutral font-semibold">Client Review</span>
      </nav>

      {/* Action bar */}
      <div className="no-print rounded-xl bg-off-white border border-warm-white shadow-sm p-4 sticky top-2 z-10 backdrop-blur">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-blue-light">
              Internal Preview
            </p>
            <h1 className="text-xl font-semibold text-dark-neutral mt-0.5">
              {doc.clientName} · Plan Highlights
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <LinkButton href={`/documents/${doc.id}`} variant="tertiary">
              <MaterialIcon name="edit" size={16} />
              Back to Edit
            </LinkButton>
            <Button variant="secondary" type="button" onClick={handleDownloadPdf}>
              <MaterialIcon name="picture_as_pdf" size={16} />
              Download PDF
            </Button>
            <Button
              variant="primary"
              type="button"
              onClick={() => setModalOpen(true)}
            >
              <MaterialIcon name="send" size={16} />
              Send to Client
            </Button>
          </div>
        </div>
      </div>

      {/* The client-facing document, rendered inside a "page" frame */}
      <div className="relative">
        {/* Watermark overlay — excluded from the printed PDF */}
        <div
          aria-hidden
          className="no-print pointer-events-none absolute inset-0 z-10 flex items-start justify-end p-4"
        >
          <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-blue-dark/40 border border-blue-dark/20 rounded px-2 py-0.5 bg-off-white/70">
            Internal Preview
          </span>
        </div>
        <div className="print-document">
          <ClientReviewDocument
            doc={doc}
            sections={sections}
            preparedBy={{ name: CURRENT_USER.name, role: CURRENT_USER.role }}
          />
        </div>
      </div>

      <SendToClientModal
        doc={doc}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
