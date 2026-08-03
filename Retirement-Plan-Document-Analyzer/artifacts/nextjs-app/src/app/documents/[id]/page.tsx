// Document detail route — Screen 2: Extraction Review & Edit.
// Renders one of: not-found, processing, error, or the full review UI.
import Link from "next/link";
import { EyebrowLabel } from "@/components/ui/EyebrowLabel";
import { LinkButton } from "@/components/ui/Button";
import { MaterialIcon } from "@/components/ui/MaterialIcon";
import { StatusBadge } from "@/components/ui/Badge";
import { ExtractionReview } from "@/components/extraction/ExtractionReview";
import { getDocument } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const doc = getDocument(id);

  if (!doc) {
    return <NotFoundState />;
  }

  if (doc.status === "processing") {
    return <ProcessingState fileName={doc.fileName} clientName={doc.clientName} />;
  }

  if (doc.status === "error") {
    return (
      <ErrorState
        fileName={doc.fileName}
        clientName={doc.clientName}
        errorMessage={doc.errorMessage}
      />
    );
  }

  if (!doc.fields || doc.fields.length === 0) {
    return (
      <EmptyExtractionState
        fileName={doc.fileName}
        clientName={doc.clientName}
        status={doc.status}
      />
    );
  }

  return <ExtractionReview doc={doc} />;
}

// ── State views ───────────────────────────────────────────────────────────

function CenteredCard({
  iconName,
  iconAccent,
  eyebrow,
  title,
  children,
}: {
  iconName: string;
  iconAccent: string;
  eyebrow: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-8">
      <nav className="text-sm">
        <Link href="/" className="text-blue-dark font-semibold hover:underline inline-flex items-center gap-1">
          <MaterialIcon name="arrow_back" size={16} />
          Back to Analyze
        </Link>
      </nav>
      <div className="rounded-xl bg-off-white border border-warm-white shadow-sm p-12 text-center">
        <div
          className={`mx-auto w-14 h-14 rounded-full flex items-center justify-center ${iconAccent}`}
        >
          <MaterialIcon name={iconName} size={28} />
        </div>
        <div className="mt-4">
          <EyebrowLabel>{eyebrow}</EyebrowLabel>
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl font-semibold text-dark-neutral">
          {title}
        </h1>
        <div className="mt-3 text-sm text-muted-neutral max-w-md mx-auto">{children}</div>
      </div>
    </div>
  );
}

function NotFoundState() {
  return (
    <CenteredCard
      iconName="folder_off"
      iconAccent="bg-warm-white text-muted-neutral"
      eyebrow="Not Found"
      title="Document Not Found"
    >
      <p>
        We couldn&apos;t find a document with that ID. It may have been removed
        or the link may be incorrect.
      </p>
      <div className="mt-6 flex justify-center">
        <LinkButton href="/" variant="secondary">
          Return to Upload
        </LinkButton>
      </div>
    </CenteredCard>
  );
}

function ProcessingState({ fileName, clientName }: { fileName: string; clientName: string }) {
  return (
    <CenteredCard
      iconName="autorenew"
      iconAccent="bg-yellow-lightest/30 text-yellow-dark"
      eyebrow={clientName}
      title={`Analyzing ${fileName}`}
    >
      <p>
        The AI extraction engine is reading the document and pulling plan design
        fields. This usually takes under a minute — refresh in a moment to see
        the results.
      </p>
      <div className="mt-4 inline-flex">
        <StatusBadge status="processing" />
      </div>
    </CenteredCard>
  );
}

function ErrorState({
  fileName,
  clientName,
  errorMessage,
}: {
  fileName: string;
  clientName: string;
  errorMessage?: string;
}) {
  return (
    <CenteredCard
      iconName="error"
      iconAccent="bg-orange-lightest/30 text-orange-dark"
      eyebrow={clientName}
      title="Extraction Failed"
    >
      <p>
        We couldn&apos;t extract plan design fields from{" "}
        <span className="font-semibold">{fileName}</span>.
      </p>
      {errorMessage && (
        <p className="mt-3 rounded-md border-l-4 border-orange-dark bg-orange-lightest/20 px-3 py-2 text-left text-xs text-orange-dark">
          {errorMessage}
        </p>
      )}
      <div className="mt-6 flex justify-center gap-3">
        <LinkButton href="/" variant="secondary">
          Upload Again
        </LinkButton>
      </div>
    </CenteredCard>
  );
}

function EmptyExtractionState({
  fileName,
  clientName,
  status,
}: {
  fileName: string;
  clientName: string;
  status: "queued" | "ready" | "needs-review";
}) {
  return (
    <CenteredCard
      iconName="hourglass_empty"
      iconAccent="bg-warm-white text-muted-neutral"
      eyebrow={clientName}
      title={`No Fields Extracted Yet for ${fileName}`}
    >
      <p>
        This document is marked <span className="font-semibold">{status}</span>{" "}
        but no plan design fields are available yet. Try refreshing in a moment.
      </p>
    </CenteredCard>
  );
}
