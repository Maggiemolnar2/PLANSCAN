// Modal that lets the RM send the client review via email (Resend).
// Submits to the sendReviewEmail server action, which renders the branded
// highlights as HTML and delivers them; shows a real success or error state.
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "../ui/Button";
import { TextInput, TextArea } from "../ui/Input";
import { MaterialIcon } from "../ui/MaterialIcon";
import { buildDefaultEmail } from "@/lib/clientReview";
import { sendReviewEmail } from "@/lib/actions";
import type { PlanDocument } from "@/lib/types";

interface Props {
  doc: PlanDocument;
  open: boolean;
  onClose: () => void;
}

export function SendToClientModal({ doc, open, onClose }: Props) {
  const defaults = useMemo(() => buildDefaultEmail(doc), [doc]);
  const [recipients, setRecipients] = useState("");
  const [subject, setSubject] = useState(defaults.subject);
  const [body, setBody] = useState(defaults.body);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  // Reset state every time the modal reopens.
  useEffect(() => {
    if (open) {
      setRecipients("");
      setSubject(defaults.subject);
      setBody(defaults.body);
      setSending(false);
      setSent(false);
      setError(null);
    }
  }, [open, defaults]);

  // Save the trigger so we can restore focus on close, and focus the first
  // input when the modal opens.
  useEffect(() => {
    if (!open) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    // Defer focus to next tick so the input is mounted.
    const t = setTimeout(() => firstFieldRef.current?.focus(), 0);
    return () => {
      clearTimeout(t);
      previouslyFocusedRef.current?.focus?.();
    };
  }, [open]);

  // Trap Tab/Shift+Tab inside the dialog and close on Escape.
  useEffect(() => {
    if (!open) return;
    function handler(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      if (e.key !== "Tab" || !dialogRef.current) return;
      const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  function validateEmails(value: string) {
    const list = value
      .split(/[,;\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (list.length === 0) return "Add at least one recipient email.";
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const invalid = list.filter((e) => !re.test(e));
    if (invalid.length) return `Invalid email: ${invalid[0]}`;
    return null;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const err = validateEmails(recipients);
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setSending(true);
    const list = recipients
      .split(/[,;\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      const result = await sendReviewEmail(doc.id, {
        recipients: list,
        subject,
        body,
      });
      if (!result.ok) {
        setError(result.error ?? "The email could not be sent.");
        return;
      }
      setSent(true);
      setTimeout(() => onClose(), 2200);
    } catch {
      setError("The email could not be sent. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-dark-neutral/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl bg-off-white shadow-xl border border-warm-white"
      >
        <header className="flex items-start justify-between gap-4 px-6 pt-6 pb-3 border-b border-warm-white">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-blue-lightest/15 text-blue-dark flex items-center justify-center">
              <MaterialIcon name="mail" size={22} />
            </div>
            <div>
              <h2
                id="send-modal-title"
                className="text-lg font-semibold text-dark-neutral"
              >
                Send to Client
              </h2>
              <p className="text-xs text-muted-neutral mt-0.5">
                Sending {doc.clientName} Plan Highlights
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-muted-neutral hover:text-dark-neutral"
          >
            <MaterialIcon name="close" size={22} />
          </button>
        </header>

        {sent ? (
          <div className="p-10 text-center">
            <div className="mx-auto w-14 h-14 rounded-full bg-green-lightest/30 text-green-dark flex items-center justify-center">
              <MaterialIcon name="mark_email_read" size={28} />
            </div>
            <h3 className="mt-4 text-xl font-semibold text-dark-neutral">
              Email Sent
            </h3>
            <p className="mt-2 text-sm text-muted-neutral max-w-sm mx-auto">
              The {doc.clientName} plan highlights were emailed and the send was
              recorded in the audit log.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div
              className="rounded-md border border-yellow-lightest/60 bg-yellow-lightest/15 px-3 py-2 text-xs text-dark-neutral flex items-start gap-2"
              role="note"
            >
              <MaterialIcon
                name="info"
                size={14}
                className="text-yellow-dark mt-0.5"
              />
              <span>
                <span className="font-semibold text-yellow-dark uppercase tracking-wider mr-1">
                  Heads up —
                </span>
                this sends a real email via Resend. Requires RESEND_API_KEY to be
                configured; a verified sender domain is needed for external
                recipients.
              </span>
            </div>

            <Field label="To" htmlFor="rcpt" required>
              <TextInput
                id="rcpt"
                type="text"
                ref={firstFieldRef}
                placeholder="client@example.com, advisor@example.com"
                value={recipients}
                onChange={(e) => {
                  setRecipients(e.target.value);
                  if (error) setError(null);
                }}
              />
              <p className="text-[11px] text-muted-neutral mt-1">
                Separate multiple addresses with commas.
              </p>
            </Field>

            <Field label="Subject" htmlFor="subj" required>
              <TextInput
                id="subj"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
              />
            </Field>

            <Field label="Message" htmlFor="body">
              <TextArea
                id="body"
                rows={7}
                value={body}
                onChange={(e) => setBody(e.target.value)}
              />
            </Field>

            <p className="flex items-center gap-2 text-xs text-muted-neutral">
              <MaterialIcon name="picture_as_pdf" size={16} className="text-blue-dark" />
              The full plan highlights are shown in the email and attached as a
              branded PDF the client can save or forward.
            </p>

            {error && (
              <div
                className="rounded-md border-l-4 border-orange-dark bg-orange-lightest/20 px-3 py-2 text-xs text-orange-dark"
                role="alert"
              >
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-warm-white">
              <Button variant="tertiary" type="button" onClick={onClose}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" disabled={sending}>
                <MaterialIcon name="send" size={16} />
                {sending ? "Sending…" : "Send Email"}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function Field({
  label,
  htmlFor,
  required,
  children,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-semibold uppercase tracking-wider text-muted-neutral mb-1"
      >
        {label}
        {required && <span className="text-orange-dark ml-0.5">*</span>}
      </label>
      {children}
    </div>
  );
}
