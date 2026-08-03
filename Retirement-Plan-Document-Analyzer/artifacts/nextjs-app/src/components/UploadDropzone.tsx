// Drag-and-drop upload zone for PDF/DOCX plan documents.
// Validates type and size, then POSTs the file to /api/extract, which persists
// the document and runs the AI extraction engine before routing to the review.
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "./ui/Button";
import { MaterialIcon } from "./ui/MaterialIcon";

const ACCEPTED_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const ACCEPTED_EXTENSIONS = [".pdf", ".docx"];
const MAX_SIZE_MB = 50;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

type DropzoneState =
  | { kind: "idle" }
  | { kind: "dragover" }
  | { kind: "processing"; fileName: string; progress: number }
  | { kind: "error"; message: string };

export function UploadDropzone() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [state, setState] = useState<DropzoneState>({ kind: "idle" });

  // Clear any in-flight simulated upload if the component unmounts.
  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  const validate = useCallback((file: File): string | null => {
    const lowerName = file.name.toLowerCase();
    const extOk = ACCEPTED_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    const typeOk = ACCEPTED_TYPES.includes(file.type) || extOk;
    if (!typeOk) {
      return `${file.name} isn't a supported file type. Upload a PDF or DOCX.`;
    }
    if (file.size > MAX_SIZE_BYTES) {
      const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
      return `${file.name} is ${sizeMb} MB. The maximum file size is ${MAX_SIZE_MB} MB.`;
    }
    return null;
  }, []);

  const startUpload = useCallback(
    (file: File) => {
      // Real upload: POST the file, animate an indeterminate-ish progress bar
      // toward ~90% while the server runs extraction, then navigate to the
      // document once the response comes back.
      setState({ kind: "processing", fileName: file.name, progress: 8 });
      let progress = 8;
      if (intervalRef.current) clearInterval(intervalRef.current);
      intervalRef.current = setInterval(() => {
        // Ease toward 90% but never reach 100 until the request resolves.
        progress = Math.min(90, progress + Math.max(1, (90 - progress) * 0.12));
        setState({ kind: "processing", fileName: file.name, progress });
      }, 500);

      const form = new FormData();
      form.append("file", file);

      fetch("/api/extract", { method: "POST", body: form })
        .then(async (res) => {
          const data = (await res.json().catch(() => ({}))) as {
            id?: string;
            error?: string;
          };
          if (intervalRef.current) clearInterval(intervalRef.current);
          if (!res.ok || !data.id) {
            setState({
              kind: "error",
              message: data.error ?? "Upload failed. Please try again.",
            });
            return;
          }
          setState({ kind: "processing", fileName: file.name, progress: 100 });
          // Navigate to the document — its page shows the review, or an error
          // state with the reason if extraction failed server-side.
          router.push(`/documents/${data.id}`);
        })
        .catch(() => {
          if (intervalRef.current) clearInterval(intervalRef.current);
          setState({
            kind: "error",
            message: "Network error during upload. Please try again.",
          });
        });
    },
    [router]
  );

  const handleFiles = useCallback(
    (files: FileList | null) => {
      // Reset the input so re-selecting the same file after an error retriggers onChange.
      if (inputRef.current) inputRef.current.value = "";
      if (!files || files.length === 0) return;
      if (files.length > 1) {
        setState({
          kind: "error",
          message: "Upload one plan document at a time.",
        });
        return;
      }
      const file = files[0];
      const err = validate(file);
      if (err) {
        setState({ kind: "error", message: err });
        return;
      }
      startUpload(file);
    },
    [validate, startUpload]
  );

  const isDragOver = state.kind === "dragover";
  const isProcessing = state.kind === "processing";
  const isError = state.kind === "error";

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          if (!isProcessing) setState({ kind: "dragover" });
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          if (!isProcessing) setState({ kind: "idle" });
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (isProcessing) return;
          handleFiles(e.dataTransfer.files);
        }}
        className={[
          "rounded-xl border-2 border-dashed p-12 text-center transition-colors duration-200",
          isDragOver
            ? "border-blue-dark bg-blue-lightest/10"
            : isError
              ? "border-orange-dark bg-orange-lightest/10"
              : "border-blue-medium/40 bg-warm-white/40 hover:bg-warm-white/70",
        ].join(" ")}
      >
        {isProcessing ? (
          <ProcessingView fileName={state.fileName} progress={state.progress} />
        ) : (
          <IdleView
            onBrowse={() => inputRef.current?.click()}
            errorMessage={isError ? state.message : null}
          />
        )}

        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      <p className="mt-3 text-xs text-muted-neutral">
        PDF or DOCX up to {MAX_SIZE_MB} MB. The document is analyzed by AI and the
        extracted fields are saved to your workspace for review.
      </p>
    </div>
  );
}

function IdleView({
  onBrowse,
  errorMessage,
}: {
  onBrowse: () => void;
  errorMessage: string | null;
}) {
  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="w-16 h-16 rounded-full flex items-center justify-center text-off-white shadow-sm"
        style={{
          background:
            "linear-gradient(135deg, var(--color-blue-light) 0%, var(--color-blue-dark) 100%)",
        }}
      >
        <MaterialIcon name="cloud_upload" size={32} />
      </div>
      <div>
        <div className="text-lg font-semibold text-dark-neutral">
          Drop a Plan Document Here
        </div>
        <div className="text-sm text-muted-neutral mt-1">
          or browse to select a file from your computer
        </div>
      </div>
      <Button variant="secondary" type="button" onClick={onBrowse}>
        <MaterialIcon name="folder_open" size={18} />
        Browse Files
      </Button>
      {errorMessage && (
        <p
          role="alert"
          className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-orange-dark max-w-md"
        >
          <MaterialIcon name="error" size={18} />
          {errorMessage}
        </p>
      )}
    </div>
  );
}

function ProcessingView({
  fileName,
  progress,
}: {
  fileName: string;
  progress: number;
}) {
  const clamped = Math.min(100, Math.max(0, progress));
  return (
    <div className="flex flex-col items-center gap-4">
      <div
        className="w-16 h-16 rounded-full flex items-center justify-center text-off-white"
        style={{
          background:
            "linear-gradient(135deg, var(--color-blue-light) 0%, var(--color-blue-dark) 100%)",
        }}
      >
        <MaterialIcon
          name="autorenew"
          size={32}
          className="animate-spin"
          style={{ animationDuration: "2s" }}
        />
      </div>
      <div className="text-xs font-semibold text-blue-dark uppercase tracking-[0.12em]">
        Processing
      </div>
      <div className="text-base text-dark-neutral">
        Analyzing <span className="font-semibold">{fileName}</span>
      </div>
      <div className="w-full max-w-md h-2 rounded-full bg-warm-white overflow-hidden">
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${clamped}%`,
            background:
              "linear-gradient(90deg, var(--color-blue-light) 0%, var(--color-blue-dark) 100%)",
          }}
        />
      </div>
      <div className="text-xs text-muted-neutral">
        Extracting plan design fields…
      </div>
    </div>
  );
}
