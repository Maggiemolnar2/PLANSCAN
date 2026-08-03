// SQLite persistence layer (server-only).
// Backs the documents, extracted fields, and audit log with a real database
// file so uploads, edits, sends, and pushes survive refreshes and restarts.
//
// On first run the tables are created and seeded from the original demo data
// (src/lib/mockData.ts + the synthesized audit log) so the app looks populated
// out of the box. Delete the SQLite file (see DATABASE_PATH below) to reset.
import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import type { PlanDocument, PlanField, PlanSource, ExtractionStatus } from "./types";
import { MOCK_DOCUMENTS } from "./mockData";
import { buildAuditLog, type AuditEntry, type AuditAction } from "./auditLog";

// ── Connection (cached across Next.js HMR reloads in dev) ───────────────────
// On Vercel the filesystem is ephemeral/read-only, so fall back to an in-memory
// SQLite database (seeded on each cold start from the demo data below). Locally
// we use a real file so uploads/edits persist across restarts. Set
// DATABASE_PATH explicitly to override either default.
const IN_MEMORY = !process.env.DATABASE_PATH && !!process.env.VERCEL;
const DB_PATH =
  process.env.DATABASE_PATH ??
  (IN_MEMORY ? ":memory:" : path.join(process.cwd(), "data", "app.db"));

declare global {
  var __planAnalyzerDb: Database.Database | undefined;
}

function initDb(): Database.Database {
  if (DB_PATH !== ":memory:") {
    try {
      fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
    } catch (err) {
      throw new Error(
        `Cannot create the database directory at "${path.dirname(DB_PATH)}" (${(err as Error).message}). ` +
          `better-sqlite3 needs a writable, persistent filesystem; this will fail on read-only or ephemeral ` +
          `serverless filesystems (e.g. Vercel). Set DATABASE_PATH to a writable path or use a hosted database.`,
      );
    }
  }
  const db = new Database(DB_PATH);
  if (DB_PATH !== ":memory:") db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS documents (
      id           TEXT PRIMARY KEY,
      fileName     TEXT NOT NULL,
      clientName   TEXT NOT NULL,
      fileType     TEXT NOT NULL,
      fileSizeMb   REAL NOT NULL,
      uploadedAt   TEXT NOT NULL,
      uploadedBy   TEXT NOT NULL,
      status       TEXT NOT NULL,
      fieldsJson   TEXT,
      errorMessage TEXT,
      updatedAt    TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS audit (
      id          TEXT PRIMARY KEY,
      timestamp   TEXT NOT NULL,
      user        TEXT NOT NULL,
      action      TEXT NOT NULL,
      documentId  TEXT NOT NULL,
      fileName    TEXT NOT NULL,
      clientName  TEXT NOT NULL,
      detail      TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_ts ON audit (timestamp);
  `);
  migrate(db);
  seedIfEmpty(db);
  return db;
}

// Additive schema migrations for databases created before a column existed.
// SQLite has no "ADD COLUMN IF NOT EXISTS", so we check the table info first.
function migrate(db: Database.Database) {
  const cols = db.prepare("PRAGMA table_info(documents)").all() as { name: string }[];
  const has = (name: string) => cols.some((c) => c.name === name);
  // sourcesJson: ordered base + amendment documents making up the record.
  if (!has("sourcesJson")) {
    db.exec("ALTER TABLE documents ADD COLUMN sourcesJson TEXT");
  }
}

export function getDb(): Database.Database {
  if (!globalThis.__planAnalyzerDb) {
    globalThis.__planAnalyzerDb = initDb();
  }
  return globalThis.__planAnalyzerDb;
}

// ── Row <-> domain mapping ──────────────────────────────────────────────────
interface DocumentRow {
  id: string;
  fileName: string;
  clientName: string;
  fileType: string;
  fileSizeMb: number;
  uploadedAt: string;
  uploadedBy: string;
  status: string;
  fieldsJson: string | null;
  sourcesJson: string | null;
  errorMessage: string | null;
}

function rowToDocument(row: DocumentRow): PlanDocument {
  return {
    id: row.id,
    fileName: row.fileName,
    clientName: row.clientName,
    fileType: row.fileType === "docx" ? "docx" : "pdf",
    fileSizeMb: row.fileSizeMb,
    uploadedAt: row.uploadedAt,
    uploadedBy: row.uploadedBy,
    status: row.status as ExtractionStatus,
    fields: row.fieldsJson ? (JSON.parse(row.fieldsJson) as PlanField[]) : undefined,
    sources: row.sourcesJson ? (JSON.parse(row.sourcesJson) as PlanSource[]) : undefined,
    errorMessage: row.errorMessage ?? undefined,
  };
}

// ── Seeding ─────────────────────────────────────────────────────────────────
function seedIfEmpty(db: Database.Database) {
  const count = (db.prepare("SELECT COUNT(*) AS n FROM documents").get() as { n: number }).n;
  if (count > 0) return;

  const insertDoc = db.prepare(`
    INSERT INTO documents
      (id, fileName, clientName, fileType, fileSizeMb, uploadedAt, uploadedBy, status, fieldsJson, errorMessage, updatedAt)
    VALUES
      (@id, @fileName, @clientName, @fileType, @fileSizeMb, @uploadedAt, @uploadedBy, @status, @fieldsJson, @errorMessage, @updatedAt)
  `);
  const insertAudit = db.prepare(`
    INSERT INTO audit (id, timestamp, user, action, documentId, fileName, clientName, detail)
    VALUES (@id, @timestamp, @user, @action, @documentId, @fileName, @clientName, @detail)
  `);

  const seed = db.transaction(() => {
    for (const d of MOCK_DOCUMENTS) {
      insertDoc.run({
        id: d.id,
        fileName: d.fileName,
        clientName: d.clientName,
        fileType: d.fileType,
        fileSizeMb: d.fileSizeMb,
        uploadedAt: d.uploadedAt,
        uploadedBy: d.uploadedBy,
        status: d.status,
        fieldsJson: d.fields ? JSON.stringify(d.fields) : null,
        errorMessage: null,
        updatedAt: d.uploadedAt,
      });
    }
    for (const e of buildAuditLog(MOCK_DOCUMENTS)) {
      insertAudit.run(e);
    }
  });
  seed();
}

// ── Documents ───────────────────────────────────────────────────────────────
export function listDocuments(): PlanDocument[] {
  const rows = getDb()
    .prepare("SELECT * FROM documents ORDER BY uploadedAt DESC")
    .all() as DocumentRow[];
  return rows.map(rowToDocument);
}

export function getDocument(id: string): PlanDocument | null {
  const row = getDb().prepare("SELECT * FROM documents WHERE id = ?").get(id) as
    | DocumentRow
    | undefined;
  return row ? rowToDocument(row) : null;
}

export interface NewDocumentInput {
  id: string;
  fileName: string;
  clientName: string;
  fileType: "pdf" | "docx";
  fileSizeMb: number;
  uploadedBy: string;
  status?: ExtractionStatus;
}

export function createDocument(input: NewDocumentInput): void {
  const now = new Date().toISOString();
  getDb()
    .prepare(`
      INSERT INTO documents
        (id, fileName, clientName, fileType, fileSizeMb, uploadedAt, uploadedBy, status, fieldsJson, errorMessage, updatedAt)
      VALUES
        (@id, @fileName, @clientName, @fileType, @fileSizeMb, @uploadedAt, @uploadedBy, @status, NULL, NULL, @updatedAt)
    `)
    .run({
      ...input,
      status: input.status ?? "processing",
      uploadedAt: now,
      updatedAt: now,
    });
}

export function updateDocument(
  id: string,
  patch: {
    status?: ExtractionStatus;
    fields?: PlanField[];
    sources?: PlanSource[];
    errorMessage?: string | null;
  },
): void {
  const existing = getDb().prepare("SELECT id FROM documents WHERE id = ?").get(id);
  if (!existing) return;
  const sets: string[] = ["updatedAt = @updatedAt"];
  const params: Record<string, unknown> = { id, updatedAt: new Date().toISOString() };
  if (patch.status !== undefined) {
    sets.push("status = @status");
    params.status = patch.status;
  }
  if (patch.fields !== undefined) {
    sets.push("fieldsJson = @fieldsJson");
    params.fieldsJson = JSON.stringify(patch.fields);
  }
  if (patch.sources !== undefined) {
    sets.push("sourcesJson = @sourcesJson");
    params.sourcesJson = JSON.stringify(patch.sources);
  }
  if (patch.errorMessage !== undefined) {
    sets.push("errorMessage = @errorMessage");
    params.errorMessage = patch.errorMessage;
  }
  getDb().prepare(`UPDATE documents SET ${sets.join(", ")} WHERE id = @id`).run(params);
}

// ── Audit log ───────────────────────────────────────────────────────────────
export function appendAudit(entry: {
  action: AuditAction;
  documentId: string;
  fileName: string;
  clientName: string;
  user: string;
  detail: string;
  timestamp?: string;
}): void {
  getDb()
    .prepare(`
      INSERT INTO audit (id, timestamp, user, action, documentId, fileName, clientName, detail)
      VALUES (@id, @timestamp, @user, @action, @documentId, @fileName, @clientName, @detail)
    `)
    .run({
      id: `audit_${crypto.randomUUID()}`,
      timestamp: entry.timestamp ?? new Date().toISOString(),
      user: entry.user,
      action: entry.action,
      documentId: entry.documentId,
      fileName: entry.fileName,
      clientName: entry.clientName,
      detail: entry.detail,
    });
}

export function listAudit(): AuditEntry[] {
  return getDb()
    .prepare("SELECT * FROM audit ORDER BY timestamp DESC")
    .all() as AuditEntry[];
}
