// AI extraction engine (server-only).
// Sends an uploaded plan document to Claude and returns the structured
// PlanField[] the rest of the app already knows how to render, review, and push.
//
// - PDFs are sent to Claude as a native document block (base64).
// - DOCX files are converted to plain text first (Claude doesn't ingest .docx).
// - Output is constrained to a JSON schema via structured outputs, so the
//   response always parses into the expected shape.
import Anthropic from "@anthropic-ai/sdk";
import mammoth from "mammoth";
import { PLAN_FIELD_SCHEMA } from "./mockData";
import type { ConfidenceLevel, PlanField } from "./types";

// Claude's request body has a ~32MB ceiling; base64 inflates bytes ~33%, so we
// cap inline PDFs conservatively. Typical plan documents are well under this.
const MAX_PDF_BYTES = 24 * 1024 * 1024;

// Claude is reached through Vercel AI Gateway (unified key / billing / spend
// monitoring), not api.anthropic.com. The gateway is Anthropic-Messages-API
// compatible, so the official SDK works with only a baseURL + model-id change.
const GATEWAY_BASE_URL = "https://ai-gateway.vercel.sh";
const MODEL = "anthropic/claude-opus-4.8";

// Raw shape returned by the model (keyed by Salesforce field name).
interface RawField {
  salesforceField: string;
  value: string;
  confidence: string;
  confidenceReason: string;
  sourceExcerpt: string;
}

/** Thrown for user-actionable problems (missing key, file too big, bad output). */
export class ExtractionError extends Error {}

function getClient(): Anthropic {
  // AI Gateway API key for local/dev; Vercel injects VERCEL_OIDC_TOKEN in prod.
  const apiKey = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  if (!apiKey) {
    throw new ExtractionError(
      "AI_GATEWAY_API_KEY is not set. Add your Vercel AI Gateway key to the environment " +
        "(see .env.example) so the extraction engine can reach Claude through the gateway. " +
        "(On Vercel deploys, VERCEL_OIDC_TOKEN is provided automatically.)",
    );
  }
  return new Anthropic({ apiKey, baseURL: GATEWAY_BASE_URL });
}

// JSON schema the model must fill. `enum` on salesforceField keeps the model
// anchored to the exact Salesforce field names from the PRD.
const OUTPUT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["fields"],
  properties: {
    fields: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["salesforceField", "value", "confidence", "confidenceReason", "sourceExcerpt"],
        properties: {
          salesforceField: {
            type: "string",
            enum: PLAN_FIELD_SCHEMA.map((f) => f.salesforceField),
          },
          value: { type: "string" },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
          confidenceReason: { type: "string" },
          sourceExcerpt: { type: "string" },
        },
      },
    },
  },
} as const;

function buildSystemPrompt(): string {
  const fieldList = PLAN_FIELD_SCHEMA.map(
    (f) => `- ${f.label} [${f.category}] → ${f.salesforceField}`,
  ).join("\n");

  return [
    "You are a retirement-plan document analyst for OneDigital. You read 401(k) plan documents (adoption agreements, basic plan documents, restatements, summary plan descriptions) and extract specific plan-design provisions into structured data for a relationship manager to review.",
    "",
    "Extract a value for EVERY field in the schema below. Return one entry per field, using the exact `salesforceField` key shown.",
    "",
    "For each field:",
    "- `value`: the provision as stated in the document, written concisely and plainly (e.g. \"100% of first 3% deferred, 50% of next 2%\"). Do not editorialize.",
    "- `confidence`: \"high\" when the document states it explicitly and unambiguously; \"medium\" when inferred from indirect language or assembled from multiple clauses; \"low\" when uncertain, cross-referenced, or not clearly present.",
    "- `confidenceReason`: for medium/low, one short sentence explaining the uncertainty. Empty string for high confidence.",
    "- `sourceExcerpt`: for medium/low, a SHORT verbatim quote (one sentence or clause) from the document that supports the value, so the reviewer can verify it. Empty string for high confidence.",
    "- If a field is genuinely not addressed in the document, set `value` to \"Not specified in document\", `confidence` to \"low\", and explain in `confidenceReason`.",
    "",
    "Do not invent facts. Never output real values you are unsure of at high confidence — downgrade instead. Base everything strictly on the provided document.",
    "",
    "Fields to extract (label [category] → salesforceField):",
    fieldList,
  ].join("\n");
}

function toPlanFields(raw: RawField[]): PlanField[] {
  const byKey = new Map(raw.map((r) => [r.salesforceField, r]));
  // Iterate the canonical schema so output is complete and consistently ordered,
  // regardless of what the model returned or in which order.
  return PLAN_FIELD_SCHEMA.map((schema) => {
    const r = byKey.get(schema.salesforceField);
    const confidence: ConfidenceLevel =
      r?.confidence === "high" || r?.confidence === "medium" || r?.confidence === "low"
        ? r.confidence
        : "low";
    const reason = r?.confidenceReason?.trim();
    const excerpt = r?.sourceExcerpt?.trim();
    return {
      label: schema.label,
      salesforceField: schema.salesforceField,
      category: schema.category,
      value: r?.value?.trim() || "Not specified in document",
      confidence: r ? confidence : "low",
      confidenceReason: reason || (r ? undefined : "Field not returned by the extraction engine."),
      sourceExcerpt: excerpt || undefined,
    };
  });
}

async function buildUserContent(
  buffer: Buffer,
  fileType: "pdf" | "docx",
): Promise<Anthropic.ContentBlockParam[]> {
  if (fileType === "pdf") {
    if (buffer.byteLength > MAX_PDF_BYTES) {
      throw new ExtractionError(
        `This PDF is ${(buffer.byteLength / (1024 * 1024)).toFixed(1)} MB, which exceeds the ${(
          MAX_PDF_BYTES /
          (1024 * 1024)
        ).toFixed(0)} MB limit for direct analysis. Try a smaller file or a DOCX version.`,
      );
    }
    return [
      {
        type: "document",
        source: {
          type: "base64",
          media_type: "application/pdf",
          data: buffer.toString("base64"),
        },
      },
      { type: "text", text: "Extract the plan-design fields from this plan document." },
    ];
  }

  // DOCX → plain text, then send as text.
  const { value: text } = await mammoth.extractRawText({ buffer });
  if (!text.trim()) {
    throw new ExtractionError(
      "No readable text was found in this DOCX. It may be empty or image-only.",
    );
  }
  return [
    {
      type: "text",
      text: `Plan document text follows between the markers.\n\n<plan_document>\n${text}\n</plan_document>\n\nExtract the plan-design fields from this plan document.`,
    },
  ];
}

/**
 * Extract structured plan-design fields from an uploaded document.
 * Throws {@link ExtractionError} for user-actionable failures.
 */
export async function extractPlanFields(
  buffer: Buffer,
  fileType: "pdf" | "docx",
): Promise<PlanField[]> {
  const client = getClient();
  const content = await buildUserContent(buffer, fileType);

  let response: Anthropic.Message;
  try {
    response = await client.messages.create({
      model: MODEL,
      max_tokens: 16000,
      system: buildSystemPrompt(),
      output_config: { format: { type: "json_schema", schema: OUTPUT_SCHEMA } },
      messages: [{ role: "user", content }],
    });
  } catch (err) {
    // Surface a clean message; the SDK's typed errors carry a status + message.
    const message = err instanceof Error ? err.message : "Unknown error";
    throw new ExtractionError(`The extraction engine call failed: ${message}`);
  }

  if (response.stop_reason === "refusal") {
    throw new ExtractionError(
      "The extraction engine declined to process this document. Please review the file and try again.",
    );
  }

  const textBlock = response.content.find(
    (b): b is Anthropic.TextBlock => b.type === "text",
  );
  if (!textBlock) {
    throw new ExtractionError("The extraction engine returned no structured output.");
  }

  let parsed: { fields: RawField[] };
  try {
    parsed = JSON.parse(textBlock.text);
  } catch {
    throw new ExtractionError("The extraction engine returned output that could not be parsed.");
  }

  return toPlanFields(Array.isArray(parsed.fields) ? parsed.fields : []);
}

/** True when at least one field needs human review (low confidence). */
export function needsReview(fields: PlanField[]): boolean {
  return fields.some((f) => f.confidence === "low");
}

// ── Amendment layering ───────────────────────────────────────────────────────
// An amendment restates specific provisions of a plan without repeating the
// whole document. Rather than re-extract everything, we send Claude the CURRENT
// provisions plus the amendment and ask only for what the amendment *changes* —
// so untouched (and reviewer-edited) fields are left alone by the caller.

export interface AmendmentChange {
  salesforceField: string;
  value: string;
  confidence: ConfidenceLevel;
  confidenceReason: string;
  sourceExcerpt: string;
}

export interface AmendmentAnalysis {
  // Effective date of the amendment as stated in it ("" if not found).
  effectiveDate: string;
  // One-line plain summary of what the amendment changes.
  changeSummary: string;
  changes: AmendmentChange[];
}

const AMENDMENT_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["effectiveDate", "changeSummary", "changes"],
  properties: {
    effectiveDate: { type: "string" },
    changeSummary: { type: "string" },
    changes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["salesforceField", "value", "confidence", "confidenceReason", "sourceExcerpt"],
        properties: {
          salesforceField: {
            type: "string",
            enum: PLAN_FIELD_SCHEMA.map((f) => f.salesforceField),
          },
          value: { type: "string" },
          confidence: { type: "string", enum: ["high", "medium", "low"] },
          confidenceReason: { type: "string" },
          sourceExcerpt: { type: "string" },
        },
      },
    },
  },
} as const;

function buildAmendmentSystemPrompt(current: PlanField[]): string {
  const fieldList = PLAN_FIELD_SCHEMA.map(
    (f) => `- ${f.label} [${f.category}] → ${f.salesforceField}`,
  ).join("\n");
  const currentProvisions = current
    .map((f) => `- ${f.salesforceField}: ${f.value}`)
    .join("\n");

  return [
    "You are a retirement-plan document analyst for OneDigital. You are reviewing an AMENDMENT to a 401(k) plan whose current provisions have already been extracted. Amendments restate or override specific provisions of the base Adoption Agreement — they do NOT repeat the entire plan.",
    "",
    "Your job: identify ONLY the provisions this amendment actually changes, and return the new value for each. Do NOT return fields the amendment leaves untouched. If the amendment doesn't change a field, omit it entirely.",
    "",
    "Also determine the amendment's effective date (the date the changes take effect, as stated in the document) and a one-line plain-language summary of what it changes.",
    "",
    "For each changed field:",
    "- `salesforceField`: the exact key from the schema below.",
    "- `value`: the NEW provision as amended, written concisely and plainly. Do not editorialize.",
    "- `confidence`: \"high\" when the amendment states the change explicitly; \"medium\" when inferred or assembled from multiple clauses; \"low\" when uncertain.",
    "- `confidenceReason`: for medium/low, one short sentence on the uncertainty. Empty string for high.",
    "- `sourceExcerpt`: a SHORT verbatim quote from the amendment supporting the new value. Empty string only if truly unavailable.",
    "",
    "Do not invent changes. If the amendment is purely administrative (e.g. a name/address change) and touches none of the schema fields, return an empty `changes` array with a summary saying so.",
    "",
    "Current provisions (for reference — these are the values before this amendment):",
    currentProvisions,
    "",
    "Fields you may report changes to (label [category] → salesforceField):",
    fieldList,
  ].join("\n");
}

/**
 * Analyze an amendment against the current provisions and return only the
 * changes it makes. The caller decides how to apply them (preserving edits,
 * flagging conflicts, recording history).
 */
export async function analyzeAmendment(
  buffer: Buffer,
  fileType: "pdf" | "docx",
  current: PlanField[],
): Promise<AmendmentAnalysis> {
  const client = getClient();
  const content = await buildUserContent(buffer, fileType);
  // Replace the generic instruction text block with an amendment-specific one.
  const contentWithPrompt: Anthropic.ContentBlockParam[] = content.map((block) =>
    block.type === "text"
      ? {
          type: "text",
          text: block.text.replace(
            /Extract the plan-design fields from this plan document\./,
            "This is an amendment. Return only the provisions it changes, its effective date, and a one-line summary.",
          ),
        }
      : block,
  );

  let response: Anthropic.Message;
  try {
    response = await client.messages.create({
      model: MODEL,
      max_tokens: 8000,
      system: buildAmendmentSystemPrompt(current),
      output_config: { format: { type: "json_schema", schema: AMENDMENT_SCHEMA } },
      messages: [{ role: "user", content: contentWithPrompt }],
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    throw new ExtractionError(`The amendment analysis call failed: ${message}`);
  }

  if (response.stop_reason === "refusal") {
    throw new ExtractionError(
      "The extraction engine declined to process this amendment. Please review the file and try again.",
    );
  }

  const textBlock = response.content.find(
    (b): b is Anthropic.TextBlock => b.type === "text",
  );
  if (!textBlock) {
    throw new ExtractionError("The amendment analysis returned no structured output.");
  }

  let parsed: AmendmentAnalysis;
  try {
    parsed = JSON.parse(textBlock.text);
  } catch {
    throw new ExtractionError("The amendment analysis returned output that could not be parsed.");
  }

  // Keep only changes that map to a known field, and normalize confidence.
  const known = new Set(PLAN_FIELD_SCHEMA.map((f) => f.salesforceField));
  const changes = (Array.isArray(parsed.changes) ? parsed.changes : [])
    .filter((c) => known.has(c.salesforceField))
    .map((c) => ({
      salesforceField: c.salesforceField,
      value: (c.value ?? "").trim(),
      confidence:
        c.confidence === "high" || c.confidence === "medium" || c.confidence === "low"
          ? c.confidence
          : "low",
      confidenceReason: (c.confidenceReason ?? "").trim(),
      sourceExcerpt: (c.sourceExcerpt ?? "").trim(),
    }))
    .filter((c) => c.value.length > 0);

  return {
    effectiveDate: (parsed.effectiveDate ?? "").trim(),
    changeSummary: (parsed.changeSummary ?? "").trim(),
    changes,
  };
}
