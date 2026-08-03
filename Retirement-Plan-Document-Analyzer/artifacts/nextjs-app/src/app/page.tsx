// Landing page: Upload zone + Recent uploads table.
// This is the entry point for the prototype since there is no auth.
import { UploadDropzone } from "@/components/UploadDropzone";
import { RecentUploadsTable } from "@/components/RecentUploadsTable";
import { EyebrowLabel } from "@/components/ui/EyebrowLabel";
import { MaterialIcon } from "@/components/ui/MaterialIcon";
import { listDocuments } from "@/lib/db";

// Read from the database on every request so newly uploaded documents appear.
export const dynamic = "force-dynamic";

export default function HomePage() {
  const documents = listDocuments();
  const stats = [
    {
      label: "Documents Analyzed",
      value: documents.length,
      icon: "description",
      accent: "bg-blue-lightest/15 text-blue-dark",
    },
    {
      label: "Ready for Review",
      value: documents.filter((d) => d.status === "ready").length,
      icon: "check_circle",
      accent: "bg-green-lightest/25 text-green-dark",
    },
    {
      label: "Needs Attention",
      value: documents.filter(
        (d) => d.status === "needs-review" || d.status === "error",
      ).length,
      icon: "report",
      accent: "bg-orange-lightest/25 text-orange-dark",
    },
    {
      label: "Processing",
      value: documents.filter((d) => d.status === "processing").length,
      icon: "sync",
      accent: "bg-yellow-lightest/30 text-yellow-dark",
    },
  ];

  return (
    <div className="space-y-16">
      <section>
        <EyebrowLabel>
          <span className="text-blue-light">Practice Builder</span>
        </EyebrowLabel>
        <h1 className="mt-2 text-4xl sm:text-5xl font-semibold text-dark-neutral">
          Analyze a Plan Document
        </h1>
        <p className="mt-4 max-w-2xl text-base text-muted-neutral">
          Upload a 401(k) plan document to extract key plan design features,
          generate a branded client review, and prepare data for Salesforce.
        </p>

        {/* Quick-stat strip — uses category accent colors per brand guide */}
        <dl className="mt-8 grid grid-cols-2 sm:grid-cols-4 gap-4">
          {stats.map((s) => (
            <div
              key={s.label}
              className="rounded-lg bg-off-white shadow-sm p-4 flex items-center gap-3 border border-warm-white"
            >
              <div
                className={`w-10 h-10 rounded-lg flex items-center justify-center ${s.accent}`}
              >
                <MaterialIcon name={s.icon} size={22} />
              </div>
              <div className="leading-tight">
                <dd className="text-2xl font-semibold text-dark-neutral">
                  {s.value}
                </dd>
                <dt className="text-xs text-muted-neutral">{s.label}</dt>
              </div>
            </div>
          ))}
        </dl>

        <div className="mt-10">
          <UploadDropzone />
        </div>
      </section>

      <section>
        <div className="flex items-end justify-between mb-6">
          <div>
            <EyebrowLabel>
              <span className="text-orange-dark">Recent Activity</span>
            </EyebrowLabel>
            <h2 className="mt-2 text-2xl sm:text-3xl font-semibold text-dark-neutral">
              Recent Uploads
            </h2>
          </div>
          <span className="text-sm text-muted-neutral">
            {documents.length} document{documents.length === 1 ? "" : "s"} total
          </span>
        </div>
        <RecentUploadsTable documents={documents} />
      </section>
    </div>
  );
}
