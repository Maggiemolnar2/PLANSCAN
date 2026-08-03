// Audit Log route — Screen 5.
import { AuditLog } from "@/components/audit/AuditLog";
import { listAudit } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function AuditLogPage() {
  // Real audit entries from the database (seeded on first run, appended to by
  // every upload, edit, and send).
  const entries = listAudit();
  return <AuditLog entries={entries} />;
}
