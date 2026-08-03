// Email delivery via Resend (server-only).
// Renders the client review as a branded HTML email AND attaches it as a
// branded one-page PDF, so the client both sees the summary inline and gets a
// downloadable file they can save or forward.
import { Resend } from "resend";
import { buildClientReviewSections } from "./clientReview";
import { renderClientReviewPdf, reviewPdfFilename } from "./reviewPdf";
import type { PlanDocument } from "./types";

/** Thrown for user-actionable email problems (missing key/config, send failure). */
export class EmailError extends Error {}

const BRAND_BLUE = "#0b3d5c";
const BRAND_LIGHT = "#f4f1ea";
const TEXT = "#2b2b2b";
const MUTED = "#6b6b6b";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderHtml(doc: PlanDocument, messageBody: string): string {
  const sections = buildClientReviewSections(doc);
  const intro = escapeHtml(messageBody).replace(/\n/g, "<br/>");

  const sectionHtml = sections
    .map((section) => {
      const rows = section.rows
        .map(
          (r) => `
          <tr>
            <td style="padding:8px 12px;border-bottom:1px solid #eee;color:${MUTED};width:45%;vertical-align:top;">${escapeHtml(
              r.label,
            )}</td>
            <td style="padding:8px 12px;border-bottom:1px solid #eee;color:${TEXT};font-weight:600;">${escapeHtml(
              r.value,
            )}</td>
          </tr>`,
        )
        .join("");
      return `
        <div style="margin:0 0 24px 0;">
          <h2 style="font-size:15px;color:${BRAND_BLUE};margin:0 0 8px 0;text-transform:uppercase;letter-spacing:0.06em;">${escapeHtml(
            section.title,
          )}</h2>
          <p style="font-size:13px;color:${MUTED};margin:0 0 10px 0;">${escapeHtml(section.intro)}</p>
          <table style="width:100%;border-collapse:collapse;font-size:14px;">${rows}</table>
        </div>`;
    })
    .join("");

  return `<!doctype html>
  <html><body style="margin:0;padding:0;background:${BRAND_LIGHT};font-family:Arial,Helvetica,sans-serif;">
    <div style="max-width:640px;margin:0 auto;padding:24px;">
      <div style="background:${BRAND_BLUE};color:#fff;padding:20px 24px;border-radius:8px 8px 0 0;">
        <div style="font-size:12px;letter-spacing:0.14em;text-transform:uppercase;opacity:0.8;">OneDigital · Practice Builder</div>
        <div style="font-size:22px;font-weight:700;margin-top:4px;">${escapeHtml(doc.clientName)} — Plan Highlights</div>
      </div>
      <div style="background:#fff;padding:24px;border-radius:0 0 8px 8px;border:1px solid #e6e2d8;border-top:none;">
        <div style="font-size:14px;color:${TEXT};margin-bottom:24px;">${intro}</div>
        ${sectionHtml}
        <p style="font-size:11px;color:${MUTED};margin-top:24px;border-top:1px solid #eee;padding-top:12px;">
          Prepared by your OneDigital advisory team. This summary is for informational purposes and does not replace the official plan document.
        </p>
      </div>
    </div>
  </body></html>`;
}

export interface SendReviewArgs {
  to: string[];
  subject: string;
  body: string;
  doc: PlanDocument;
}

export async function sendClientReviewEmail(args: SendReviewArgs): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new EmailError(
      "RESEND_API_KEY is not set. Add your Resend API key to the environment (see .env.example) to enable email delivery.",
    );
  }
  // Resend requires a verified sender domain for arbitrary recipients; their
  // shared onboarding sender works for testing to the account owner's address.
  const from = process.env.EMAIL_FROM ?? "OneDigital Plan Analyzer <onboarding@resend.dev>";

  // Attach the review as a branded one-page PDF so the client gets the actual
  // summary as a file, not just the inline message. Resend's /emails call is
  // JSON, and a Node Buffer doesn't survive JSON.stringify — so send the content
  // as a base64 string, which is what the Resend API expects.
  const pdfBase64 = renderClientReviewPdf(args.doc).toString("base64");

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from,
    to: args.to,
    subject: args.subject,
    html: renderHtml(args.doc, args.body),
    attachments: [{ filename: reviewPdfFilename(args.doc), content: pdfBase64 }],
  });
  if (error) {
    throw new EmailError(error.message || "Resend rejected the message.");
  }
}
