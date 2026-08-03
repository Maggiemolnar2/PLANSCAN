// Server-side: render the client review as a branded one-page PDF so it can be
// attached to the review email (the client gets the summary as a real file, not
// only inline in the message body). Uses jsPDF, which runs in Node.
import { jsPDF } from "jspdf";
import { buildClientReviewSections } from "./clientReview";
import type { PlanDocument } from "./types";

// Brand palette (matches the inline email HTML).
const BLUE = { r: 11, g: 61, b: 92 };
const TEXT = { r: 43, g: 43, b: 43 };
const MUTED = { r: 107, g: 107, b: 107 };

/** Filename-safe base derived from the client name. */
export function reviewPdfFilename(doc: PlanDocument): string {
  const safe = doc.clientName.replace(/[^a-z0-9]+/gi, "-").replace(/^-+|-+$/g, "") || "Client";
  return `${safe}-Plan-Highlights.pdf`;
}

export function renderClientReviewPdf(doc: PlanDocument): Buffer {
  const pdf = new jsPDF({ unit: "pt", format: "letter" });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const margin = 48;
  const contentW = pageW - margin * 2;
  let y = margin;

  const ensure = (needed: number) => {
    if (y + needed > pageH - margin) {
      pdf.addPage();
      y = margin;
    }
  };

  // Header band
  pdf.setFillColor(BLUE.r, BLUE.g, BLUE.b);
  pdf.rect(0, 0, pageW, 84, "F");
  pdf.setTextColor(255, 255, 255);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(9);
  pdf.text("ONEDIGITAL · PRACTICE BUILDER", margin, 34);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(18);
  pdf.text(`${doc.clientName} — Plan Highlights`, margin, 60);
  y = 84 + 28;

  for (const section of buildClientReviewSections(doc)) {
    ensure(40);
    pdf.setTextColor(BLUE.r, BLUE.g, BLUE.b);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.text(section.title.toUpperCase(), margin, y);
    y += 16;

    if (section.intro) {
      pdf.setTextColor(MUTED.r, MUTED.g, MUTED.b);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9.5);
      const introLines = pdf.splitTextToSize(section.intro, contentW) as string[];
      ensure(introLines.length * 12);
      pdf.text(introLines, margin, y);
      y += introLines.length * 12 + 6;
    }

    const labelW = contentW * 0.42;
    const valueX = margin + labelW + 12;
    const valueW = contentW - labelW - 12;
    for (const row of section.rows) {
      pdf.setFontSize(10);
      const labelLines = pdf.splitTextToSize(row.label, labelW) as string[];
      const valueLines = pdf.splitTextToSize(row.value || "—", valueW) as string[];
      const rowH = Math.max(labelLines.length, valueLines.length) * 13 + 8;
      ensure(rowH);
      pdf.setTextColor(MUTED.r, MUTED.g, MUTED.b);
      pdf.setFont("helvetica", "normal");
      pdf.text(labelLines, margin, y);
      pdf.setTextColor(TEXT.r, TEXT.g, TEXT.b);
      pdf.setFont("helvetica", "bold");
      pdf.text(valueLines, valueX, y);
      y += rowH;
      pdf.setDrawColor(230, 230, 230);
      pdf.line(margin, y - 4, margin + contentW, y - 4);
    }
    y += 14;
  }

  ensure(40);
  pdf.setTextColor(MUTED.r, MUTED.g, MUTED.b);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  const disclaimer = pdf.splitTextToSize(
    "Prepared by your OneDigital advisory team. This summary is for informational purposes and does not replace the official plan document.",
    contentW,
  ) as string[];
  pdf.text(disclaimer, margin, y);

  return Buffer.from(pdf.output("arraybuffer"));
}
