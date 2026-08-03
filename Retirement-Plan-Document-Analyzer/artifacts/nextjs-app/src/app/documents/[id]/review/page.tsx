// Client Review Preview route — Screen 3.
// Loads the document, renders the branded one-pager + action bar, or shows
// fallback states for missing / not-yet-extracted documents.
import Link from "next/link";
import { EyebrowLabel } from "@/components/ui/EyebrowLabel";
import { LinkButton } from "@/components/ui/Button";
import { MaterialIcon } from "@/components/ui/MaterialIcon";
import { ClientReviewPreview } from "@/components/review/ClientReviewPreview";
import { getDocument } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function ClientReviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const doc = getDocument(id);

  if (!doc) {
    return (
      <NotReadyState
        title="Document Not Found"
        eyebrow="Not Found"
        icon="folder_off"
        backHref="/"
      >
        <p>
          We couldn&apos;t find a document with that ID. The client review can
          only be generated from an analyzed plan document.
        </p>
      </NotReadyState>
    );
  }

  if (!doc.fields || doc.fields.length === 0) {
    return (
      <NotReadyState
        title="Extraction Not Complete"
        eyebrow={doc.clientName}
        icon="hourglass_empty"
        backHref={`/documents/${doc.id}`}
      >
        <p>
          A client review needs reviewed plan-design fields. Once{" "}
          <span className="font-semibold">{doc.fileName}</span> finishes
          processing, return to the extraction screen to confirm the values
          before generating the client one-pager.
        </p>
      </NotReadyState>
    );
  }

  return <ClientReviewPreview doc={doc} />;
}

function NotReadyState({
  title,
  eyebrow,
  icon,
  backHref,
  children,
}: {
  title: string;
  eyebrow: string;
  icon: string;
  backHref: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-8">
      <nav className="text-sm">
        <Link
          href={backHref}
          className="text-blue-dark font-semibold hover:underline inline-flex items-center gap-1"
        >
          <MaterialIcon name="arrow_back" size={16} />
          Back
        </Link>
      </nav>
      <div className="rounded-xl bg-off-white border border-warm-white shadow-sm p-12 text-center">
        <div className="mx-auto w-14 h-14 rounded-full bg-warm-white text-muted-neutral flex items-center justify-center">
          <MaterialIcon name={icon} size={28} />
        </div>
        <div className="mt-4">
          <EyebrowLabel>{eyebrow}</EyebrowLabel>
        </div>
        <h1 className="mt-2 text-2xl sm:text-3xl font-semibold text-dark-neutral">
          {title}
        </h1>
        <div className="mt-3 text-sm text-muted-neutral max-w-md mx-auto">
          {children}
        </div>
        <div className="mt-6 flex justify-center">
          <LinkButton href={backHref} variant="secondary">
            Return
          </LinkButton>
        </div>
      </div>
    </div>
  );
}
