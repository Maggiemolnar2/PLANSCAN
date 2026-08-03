// Error boundary for the Audit Log route. Without this, a thrown render (e.g. a
// database read failure) aborts client-side navigation and leaves the user on
// the previous page with no recourse. This turns that into a recoverable screen.
"use client";

import { useEffect } from "react";
import { MaterialIcon } from "@/components/ui/MaterialIcon";

export default function AuditError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Surface the failure in the server/browser console for debugging.
    console.error("[audit] failed to render:", error);
  }, [error]);

  return (
    <div className="rounded-xl border border-orange-lightest/60 bg-off-white shadow-sm p-12 text-center">
      <div className="mx-auto w-12 h-12 rounded-full bg-orange-lightest/25 text-orange-dark flex items-center justify-center">
        <MaterialIcon name="error" size={24} />
      </div>
      <h1 className="mt-4 text-lg font-semibold text-dark-neutral">
        Couldn&apos;t load the audit log
      </h1>
      <p className="mt-1 text-sm text-muted-neutral max-w-md mx-auto">
        Something went wrong reading the audit history. This is usually
        temporary — try again.
        {error.digest ? (
          <span className="block mt-2 text-xs text-muted-neutral/70">
            Reference: {error.digest}
          </span>
        ) : null}
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 inline-flex items-center gap-1.5 rounded-md bg-blue-dark px-4 py-2 text-sm font-semibold text-off-white hover:bg-blue-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-dark focus-visible:ring-offset-2 focus-visible:ring-offset-off-white"
      >
        <MaterialIcon name="refresh" size={18} />
        Try again
      </button>
    </div>
  );
}
