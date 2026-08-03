// Server-only: turn an uploaded file into plain text so it can be included in a
// Cassidy chat message. Cassidy's API is text-only (no file input), so a file
// "attached to Jackie" really means: extract its text here, then send that text.
//
// - DOCX  → mammoth (local)
// - XLSX/XLS → SheetJS, each sheet rendered as CSV (local)
// - CSV / TXT → read as UTF-8 (local)
// - PDF / images → Claude via the AI Gateway (the same engine the app already
//   uses for extraction), which transcribes the document/scan to text.
import mammoth from "mammoth";
import * as XLSX from "xlsx";
import Anthropic from "@anthropic-ai/sdk";

/** Thrown for user-actionable problems (unsupported type, missing key, etc.). */
export class FileTextError extends Error {}

// Cap the text we splice into a chat message. Cassidy rejects very long inputs,
// and huge documents would blow past the model's useful context anyway.
const MAX_CHARS = 12_000;
// Claude's request body ceiling (base64 inflates ~33%); matches extraction.ts.
const MAX_BINARY_BYTES = 24 * 1024 * 1024;

const GATEWAY_BASE_URL = "https://ai-gateway.vercel.sh";
const MODEL = "anthropic/claude-opus-4.8";

export interface ExtractedFile {
  fileName: string;
  text: string;
  truncated: boolean;
  kind: "word" | "spreadsheet" | "csv" | "text" | "pdf" | "image";
}

function claude(): Anthropic {
  const apiKey = process.env.AI_GATEWAY_API_KEY || process.env.VERCEL_OIDC_TOKEN;
  if (!apiKey) {
    throw new FileTextError(
      "AI_GATEWAY_API_KEY is not set — it's required to read PDF and image attachments.",
    );
  }
  return new Anthropic({ apiKey, baseURL: GATEWAY_BASE_URL });
}

function cap(raw: string, kind: ExtractedFile["kind"], fileName: string): ExtractedFile {
  const text = raw.trim();
  const truncated = text.length > MAX_CHARS;
  return { fileName, kind, truncated, text: truncated ? text.slice(0, MAX_CHARS) : text };
}

// Ask Claude to transcribe a PDF or image to clean text/markdown.
async function transcribe(
  buffer: Buffer,
  as: "pdf" | "image",
  mediaType: string,
): Promise<string> {
  if (buffer.byteLength > MAX_BINARY_BYTES) {
    throw new FileTextError(
      `This file is ${(buffer.byteLength / (1024 * 1024)).toFixed(1)} MB, over the ` +
        `${(MAX_BINARY_BYTES / (1024 * 1024)).toFixed(0)} MB limit. Try a smaller file.`,
    );
  }
  const block: Anthropic.ContentBlockParam =
    as === "pdf"
      ? {
          type: "document",
          source: { type: "base64", media_type: "application/pdf", data: buffer.toString("base64") },
        }
      : {
          type: "image",
          source: {
            // Anthropic accepts png/jpeg/gif/webp.
            type: "base64",
            media_type: (mediaType || "image/png") as "image/png",
            data: buffer.toString("base64"),
          },
        };
  const res = await claude().messages.create({
    model: MODEL,
    max_tokens: 4096,
    messages: [
      {
        role: "user",
        content: [
          block,
          {
            type: "text",
            text: "Transcribe this file to clean plain text (use markdown for headings and tables). Output only the transcribed content, no commentary.",
          },
        ],
      },
    ],
  });
  return res.content
    .filter((c): c is Anthropic.TextBlock => c.type === "text")
    .map((c) => c.text)
    .join("\n");
}

export async function extractFileText(
  buffer: Buffer,
  fileName: string,
  mime: string,
): Promise<ExtractedFile> {
  const ext = fileName.toLowerCase().split(".").pop() ?? "";
  const type = mime.toLowerCase();

  if (ext === "docx" || type.includes("wordprocessingml")) {
    const { value } = await mammoth.extractRawText({ buffer });
    if (!value.trim()) throw new FileTextError("No readable text found in that Word file.");
    return cap(value, "word", fileName);
  }

  if (["xlsx", "xls"].includes(ext) || type.includes("spreadsheet") || type.includes("ms-excel")) {
    const wb = XLSX.read(buffer, { type: "buffer" });
    const parts = wb.SheetNames.map(
      (name) => `# Sheet: ${name}\n${XLSX.utils.sheet_to_csv(wb.Sheets[name])}`,
    );
    return cap(parts.join("\n\n"), "spreadsheet", fileName);
  }

  if (ext === "csv" || type === "text/csv") {
    return cap(buffer.toString("utf8"), "csv", fileName);
  }

  if (ext === "txt" || ext === "md" || type.startsWith("text/")) {
    return cap(buffer.toString("utf8"), "text", fileName);
  }

  if (ext === "pdf" || type === "application/pdf") {
    return cap(await transcribe(buffer, "pdf", "application/pdf"), "pdf", fileName);
  }

  if (["png", "jpg", "jpeg", "gif", "webp"].includes(ext) || type.startsWith("image/")) {
    const media = type.startsWith("image/") ? type : `image/${ext === "jpg" ? "jpeg" : ext}`;
    return cap(await transcribe(buffer, "image", media), "image", fileName);
  }

  throw new FileTextError(
    `Unsupported file type: "${fileName}". Try PDF, Word, Excel, CSV, text, or an image.`,
  );
}
