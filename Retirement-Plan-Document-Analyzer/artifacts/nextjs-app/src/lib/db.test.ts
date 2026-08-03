import { describe, it, expect, beforeAll } from "vitest";
import os from "node:os";
import path from "node:path";
import fs from "node:fs";

// db.ts reads DATABASE_PATH at module load, so point it at a throwaway file
// BEFORE importing the module.
let db: typeof import("./db");

beforeAll(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pda-db-"));
  process.env.DATABASE_PATH = path.join(dir, "test.db");
  db = await import("./db");
});

describe("db document + audit layer", () => {
  it("seeds demo documents on first init", () => {
    expect(db.listDocuments().length).toBeGreaterThan(0);
  });

  it("creates and retrieves a document (parameterized write round-trip)", () => {
    const id = "doc_test_create";
    db.createDocument({
      id,
      fileName: "acme-plan.pdf",
      clientName: "Acme",
      fileType: "pdf",
      fileSizeMb: 1.2,
      uploadedBy: "Tester",
      status: "processing",
    });
    const doc = db.getDocument(id);
    expect(doc?.clientName).toBe("Acme");
    expect(doc?.status).toBe("processing");
  });

  it("updates status and fields on an existing document", () => {
    const id = "doc_test_update";
    db.createDocument({
      id,
      fileName: "beta-plan.pdf",
      clientName: "Beta",
      fileType: "pdf",
      fileSizeMb: 2,
      uploadedBy: "Tester",
      status: "processing",
    });
    db.updateDocument(id, { status: "ready", fields: [] });
    expect(db.getDocument(id)?.status).toBe("ready");
  });

  it("silently ignores updates to a missing document", () => {
    expect(() => db.updateDocument("does_not_exist", { status: "ready" })).not.toThrow();
    expect(db.getDocument("does_not_exist")).toBeNull();
  });

  it("appends and lists audit entries", () => {
    const before = db.listAudit().length;
    db.appendAudit({
      action: "uploaded",
      documentId: "doc_test_create",
      fileName: "acme-plan.pdf",
      clientName: "Acme",
      user: "Tester",
      detail: "test entry",
    });
    expect(db.listAudit().length).toBe(before + 1);
  });
});
