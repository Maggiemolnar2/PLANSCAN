// Floating "Ask the assistant" chat panel, backed by the Cassidy agent via
// /api/chat. Mounted app-wide in AppShell (behind the login gate). Keeps the
// Cassidy thread id in state so the conversation has continuity.
//
// Because Cassidy's API is text-only, files are handled in this app:
//  - Upload (paperclip): the file is sent to /api/chat/extract-file, which
//    returns its text; that text is spliced into the message sent to Jackie.
//  - Download: each of Jackie's replies can be exported to PDF/Word/PPTX/Excel
//    in the browser (see lib/fileExport).
"use client";

import { useEffect, useRef, useState } from "react";
import { MaterialIcon } from "./ui/MaterialIcon";
import { downloadReply, FORMAT_META, type DownloadFormat } from "@/lib/fileExport";

interface Message {
  role: "user" | "assistant";
  text: string;
  fileName?: string; // set on a user message that carried an attachment
}

// After this long, reassure the user the request is still working. We never
// abort — Jackie's answer can take minutes, and the user should always get it.
const SLOW_NOTICE_MS = 8_000;

// What the paperclip will accept.
const ACCEPT =
  ".pdf,.doc,.docx,.xls,.xlsx,.csv,.txt,.md,.png,.jpg,.jpeg,.gif,.webp,application/pdf,image/*";

// Jackie (in Cassidy) can generate real files and return a download link to
// them inside her reply text. We surface those as actual download buttons
// rather than dumping the raw (very long, signed) URL into the message.
interface FileLink {
  label: string;
  url: string;
}

const DOC_EXT = /\.(pptx?|pdf|docx?|xlsx?|csv|zip|txt|png|jpe?g|gif|webp)(\?|#|$)/i;

function fileNameFromUrl(url: string): string {
  const path = url.split("?")[0].split("#")[0];
  try {
    return decodeURIComponent(path.split("/").pop() || "file");
  } catch {
    return path.split("/").pop() || "file";
  }
}

// Pull file links out of a reply and return the text with those long URLs
// removed (replaced by their label) so the bubble stays readable.
function parseAttachments(text: string): { clean: string; files: FileLink[] } {
  const files: FileLink[] = [];
  const seen = new Set<string>();
  const add = (label: string, url: string) => {
    if (seen.has(url)) return;
    seen.add(url);
    files.push({ label: label.trim() || fileNameFromUrl(url), url });
  };

  // Markdown links: [label](url)
  let clean = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_m, label, url) => {
    if (DOC_EXT.test(url) || DOC_EXT.test(label)) {
      add(label, url);
      return label.trim(); // drop the long URL from the displayed text
    }
    return `${label} (${url})`;
  });

  // Bare URLs that point directly at a file
  clean = clean.replace(/https?:\/\/[^\s)]+/g, (url) => {
    if (DOC_EXT.test(url)) {
      const name = fileNameFromUrl(url);
      add(name, url);
      return name;
    }
    return url;
  });

  return { clean: clean.trim(), files };
}

function iconForFile(name: string): string {
  const n = name.toLowerCase();
  if (n.endsWith(".pptx") || n.endsWith(".ppt")) return "co_present";
  if (n.endsWith(".pdf")) return "picture_as_pdf";
  if (n.endsWith(".doc") || n.endsWith(".docx")) return "description";
  if (n.endsWith(".xls") || n.endsWith(".xlsx") || n.endsWith(".csv")) return "table_chart";
  if (/\.(png|jpe?g|gif|webp)$/.test(n)) return "image";
  return "attach_file";
}

export function ChatPanel() {
  const [open, setOpen] = useState(false);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const [reading, setReading] = useState(false);
  const [slow, setSlow] = useState(false);
  const [recovering, setRecovering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Keep the latest message in view.
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, sending]);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 50);
  }, [open]);

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (f) setAttachment(f);
    e.target.value = ""; // let the same file be chosen again later
  }

  async function send() {
    const text = input.trim();
    const file = attachment;
    if ((!text && !file) || sending) return;
    setError(null);
    setInput("");
    setAttachment(null);
    setMessages((m) => [
      ...m,
      { role: "user", text: text || "Please review the attached document.", fileName: file?.name },
    ]);
    setSending(true);

    const slowTimer = setTimeout(() => setSlow(true), SLOW_NOTICE_MS);
    try {
      let message = text;

      // 1) If a file is attached, extract its text first and splice it in.
      if (file) {
        setReading(true);
        const fd = new FormData();
        fd.append("file", file);
        const exRes = await fetch("/api/chat/extract-file", { method: "POST", body: fd });
        const exData = (await exRes.json().catch(() => ({}))) as {
          fileName?: string;
          text?: string;
          truncated?: boolean;
          error?: string;
        };
        setReading(false);
        if (!exRes.ok || exData.error || !exData.text) {
          setError(exData.error ?? "Could not read that file.");
          return;
        }
        const note = exData.truncated
          ? "\n\n[Note: the document was long and was truncated to fit.]"
          : "";
        message =
          `${text || "Please review the attached document."}\n\n` +
          `--- Attached document: ${exData.fileName} ---\n${exData.text}${note}`;
      }

      // 2) Send to Jackie.
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ threadId, message }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        threadId?: string;
        reply?: string;
        error?: string;
        canPoll?: boolean;
      };
      if (data.threadId) setThreadId(data.threadId);

      if (!res.ok || data.error) {
        // If the request dropped after a long run, the workflow may still finish
        // on Cassidy's side — keep polling the thread for the result.
        if (data.canPoll && data.threadId) {
          setRecovering(true);
          const recovered = await pollForReply(data.threadId);
          setRecovering(false);
          if (recovered) {
            setMessages((m) => [...m, { role: "assistant", text: recovered }]);
            return;
          }
        }
        setError(data.error ?? "The assistant is unavailable right now.");
        return;
      }
      setMessages((m) => [...m, { role: "assistant", text: data.reply ?? "(no response)" }]);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      clearTimeout(slowTimer);
      setSlow(false);
      setReading(false);
      setRecovering(false);
      setSending(false);
    }
  }

  // After a dropped long request, poll the thread until Jackie's reply lands (or
  // we give up). Each poll is a quick read; the work continues on Cassidy.
  async function pollForReply(id: string): Promise<string | null> {
    const deadline = Date.now() + 10 * 60_000; // up to ~10 minutes
    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 12_000));
      try {
        const r = await fetch(`/api/chat/poll?threadId=${encodeURIComponent(id)}`);
        const d = (await r.json().catch(() => ({}))) as { reply?: string; pending?: boolean };
        if (d.reply) return d.reply;
      } catch {
        // Transient — keep polling until the deadline.
      }
    }
    return null;
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <div className="no-print">
      {/* Launcher button */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Ask Jackie"
          className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 rounded-full pl-4 pr-5 py-3 text-off-white font-semibold shadow-lg transition-transform hover:scale-[1.03]"
          style={{
            background:
              "linear-gradient(135deg, var(--color-blue-medium) 0%, var(--color-blue-dark) 100%)",
          }}
        >
          <MaterialIcon name="chat_bubble" size={20} />
          Ask Jackie
        </button>
      )}

      {/* Slide-over panel */}
      {open && (
        <div
          className="fixed bottom-6 right-6 z-40 flex flex-col w-[min(92vw,400px)] h-[min(80vh,620px)] rounded-2xl bg-off-white border border-warm-white shadow-2xl overflow-hidden"
          role="dialog"
          aria-label="Jackie chat"
        >
          {/* Header */}
          <div
            className="flex items-center justify-between px-4 py-3 text-off-white"
            style={{
              background:
                "linear-gradient(135deg, var(--color-blue-medium) 0%, var(--color-blue-dark) 100%)",
            }}
          >
            <div className="flex items-center gap-2">
              <span
                className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-off-white/20 text-off-white text-sm font-semibold"
                aria-hidden
              >
                J
              </span>
              <span className="font-semibold">Jackie</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chat"
              className="text-off-white/80 hover:text-off-white"
            >
              <MaterialIcon name="close" size={20} />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.length === 0 && (
              <div className="text-center text-sm text-muted-neutral mt-6">
                <div className="mx-auto w-12 h-12 rounded-full bg-blue-lightest/20 text-blue-dark flex items-center justify-center">
                  <MaterialIcon name="chat" size={24} />
                </div>
                <p className="mt-3">
                  Hi, I&apos;m Jackie. Ask me about plan design, this tool, or
                  anything I can help with. Attach a document with the paperclip,
                  and download any answer as a file.
                </p>
              </div>
            )}
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-blue-dark text-off-white px-3.5 py-2 text-sm whitespace-pre-wrap break-words">
                    {m.fileName && (
                      <div className="mb-1 flex items-center gap-1 text-xs text-off-white/80">
                        <MaterialIcon name="attach_file" size={12} />
                        <span className="truncate">{m.fileName}</span>
                      </div>
                    )}
                    {m.text}
                  </div>
                </div>
              ) : (
                <div key={i} className="flex justify-start">
                  <AssistantMessage text={m.text} />
                </div>
              ),
            )}
            {sending && (
              <div className="flex justify-start">
                <div className="bg-warm-white text-muted-neutral rounded-2xl rounded-bl-sm px-3.5 py-2 text-sm inline-flex items-center gap-1">
                  {reading ? (
                    <span className="text-xs">Reading your document…</span>
                  ) : (
                    <MaterialIcon name="more_horiz" size={20} className="animate-pulse" />
                  )}
                </div>
              </div>
            )}
            {sending && recovering && (
              <p className="text-center text-[11px] text-muted-neutral px-4">
                That request ran long — Jackie may still be finishing it on
                Cassidy. Checking for the result (this can take a few minutes)…
              </p>
            )}
            {sending && slow && !reading && !recovering && (
              <p className="text-center text-[11px] text-muted-neutral px-4">
                Jackie is working on this — complex questions (like pulling and
                analyzing a filing) can take a minute or two.
              </p>
            )}
            {error && (
              <div
                className="rounded-md border-l-4 border-orange-dark bg-orange-lightest/20 px-3 py-2 text-xs text-orange-dark"
                role="alert"
              >
                {error}
              </div>
            )}
          </div>

          {/* Composer */}
          <div className="border-t border-warm-white p-3">
            {attachment && (
              <div className="mb-2 flex items-center gap-2 rounded-md bg-warm-white px-2.5 py-1.5 text-xs text-dark-neutral">
                <MaterialIcon name="attach_file" size={14} className="text-blue-dark" />
                <span className="flex-1 truncate">{attachment.name}</span>
                <button
                  type="button"
                  onClick={() => setAttachment(null)}
                  aria-label="Remove attachment"
                  className="text-muted-neutral hover:text-orange-dark"
                >
                  <MaterialIcon name="close" size={14} />
                </button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPT}
                onChange={pickFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={sending}
                aria-label="Attach a document"
                title="Attach a document"
                className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-lg text-muted-neutral hover:text-blue-dark hover:bg-warm-white disabled:opacity-40 transition-colors"
              >
                <MaterialIcon name="attach_file" size={20} />
              </button>
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Type a message…"
                className="flex-1 resize-none max-h-28 rounded-lg border border-warm-white bg-warm-white/40 px-3 py-2 text-sm text-dark-neutral placeholder:text-muted-neutral focus:outline-none focus:ring-2 focus:ring-blue-dark"
              />
              <button
                type="button"
                onClick={send}
                disabled={sending || (!input.trim() && !attachment)}
                aria-label="Send message"
                className="shrink-0 inline-flex items-center justify-center w-10 h-10 rounded-lg bg-blue-dark text-off-white disabled:opacity-40 hover:bg-blue-medium transition-colors"
              >
                <MaterialIcon name="send" size={18} />
              </button>
            </div>
            <p className="mt-1.5 text-[10px] text-muted-neutral text-center">
              Messages are sent to your Cassidy assistant. Avoid sharing
              sensitive plan-sponsor data.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

// Renders one assistant reply: any files Jackie generated (shown as real
// download buttons for the actual file), the readable text, and a secondary
// "export this text" menu.
function AssistantMessage({ text }: { text: string }) {
  const { clean, files } = parseAttachments(text);
  const body = clean || "(no response)";
  return (
    <div className="flex flex-col items-start gap-1.5 max-w-[85%]">
      <div className="rounded-2xl rounded-bl-sm bg-warm-white text-dark-neutral px-3.5 py-2 text-sm whitespace-pre-wrap break-words w-full">
        {body}
      </div>

      {/* Real files Jackie built (e.g. a branded PowerPoint hosted by Cassidy). */}
      {files.map((f, i) => (
        <a
          key={i}
          href={f.url}
          target="_blank"
          rel="noopener noreferrer"
          download={f.label}
          className="inline-flex items-center gap-2 rounded-lg border border-blue-dark/30 bg-blue-lightest/10 px-3 py-2 text-xs font-semibold text-blue-dark hover:bg-blue-lightest/20 transition-colors w-full"
        >
          <MaterialIcon name={iconForFile(f.label)} size={18} />
          <span className="flex-1 truncate">{f.label}</span>
          <MaterialIcon name="download" size={16} />
        </a>
      ))}

      {/* Secondary: export the text of this answer as a file, generated locally. */}
      {clean && clean !== "(no response)" && <ExportTextMenu text={clean} />}
    </div>
  );
}

// Export the *text* of a reply to a file, generated in the browser (see
// fileExport). Distinct from a file Jackie herself produced; each library loads
// only when a format is picked.
function ExportTextMenu({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<DownloadFormat | null>(null);

  async function pick(fmt: DownloadFormat) {
    setBusy(fmt);
    try {
      await downloadReply(fmt, text);
    } catch {
      // Generation failed (rare) — leave the menu open so the user can retry.
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1 text-[11px] text-muted-neutral hover:text-blue-dark"
      >
        <MaterialIcon name="download" size={14} />
        Export this text
        <MaterialIcon name={open ? "expand_less" : "expand_more"} size={14} />
      </button>
      {open && (
        <div className="mt-1 flex flex-wrap gap-1">
          {(Object.keys(FORMAT_META) as DownloadFormat[]).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => pick(fmt)}
              disabled={busy !== null}
              className="inline-flex items-center gap-1 rounded border border-warm-white bg-off-white px-2 py-1 text-[11px] text-dark-neutral hover:bg-warm-white disabled:opacity-50"
            >
              <MaterialIcon name={FORMAT_META[fmt].icon} size={14} />
              {busy === fmt ? "Preparing…" : FORMAT_META[fmt].label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
