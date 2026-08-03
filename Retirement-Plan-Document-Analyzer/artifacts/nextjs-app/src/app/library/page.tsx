// Library route — the full archive of analyzed plan documents, searchable and
// filterable. Reads live from the database so newly analyzed docs appear.
import { DocumentLibrary } from "@/components/library/DocumentLibrary";
import { EyebrowLabel } from "@/components/ui/EyebrowLabel";
import { listDocuments } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function LibraryPage() {
  const documents = listDocuments();
  return (
    <div className="space-y-8">
      <header>
        <EyebrowLabel>
          <span className="text-blue-light">Practice Builder</span>
        </EyebrowLabel>
        <h1 className="mt-2 text-3xl sm:text-4xl font-semibold text-dark-neutral">
          Document Library
        </h1>
        <p className="mt-2 text-sm text-muted-neutral max-w-2xl">
          Every plan document you&apos;ve analyzed, in one place. Search by
          document, client, or uploader and filter by processing status.
        </p>
      </header>

      <DocumentLibrary documents={documents} />
    </div>
  );
}
