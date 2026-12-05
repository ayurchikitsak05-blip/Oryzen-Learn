"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Flag, X } from "lucide-react";
import { ui } from "@/components/ui/classes";
import { grievanceEmail } from "@/lib/consent/age";

/**
 * "Beta" label and "Report a mistake" (owner, 5 Dec 2026, after VaidyaGenie). Beta tells
 * students the app is still being tested; a wrong fact or a bug can be reported in one tap.
 * Reports go to our server; if that isn't reachable, the student's email app opens instead.
 */
export function BetaReport() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <span
        className="inline-flex items-center rounded-full border border-accent/30 bg-beige-2 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent"
        title="Oryzen Learn is still being tested. Some things may be unfinished or wrong."
        data-testid="beta-badge"
      >
        Beta
      </span>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-xs font-medium text-muted hover:bg-beige-2 hover:text-heading"
        data-testid="report-mistake-open"
        aria-label="Report a mistake"
      >
        <Flag className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Report a mistake</span>
      </button>
      {/* The header's blur would trap a fixed dialog inside it, so the dialog goes to the page body. */}
      {open && typeof document !== "undefined" ? createPortal(<ReportDialog onClose={() => setOpen(false)} />, document.body) : null}
    </>
  );
}

const KINDS = [
  { id: "fact", label: "A wrong fact or answer" },
  { id: "bug", label: "Something isn't working" },
  { id: "idea", label: "An idea" },
] as const;

export function ReportDialog({ onClose }: { onClose: () => void }) {
  const [kind, setKind] = useState<(typeof KINDS)[number]["id"]>("fact");
  const [text, setText] = useState("");
  const [includePage, setIncludePage] = useState(true);
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  const send = async () => {
    const page = includePage ? window.location.pathname + window.location.search : "";
    setStatus("sending");
    const response = await fetch("/api/feedback", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind, message: text.trim(), page }),
    }).catch(() => null);
    if (response?.ok) {
      setStatus("sent");
      return;
    }
    if (response && (response.status === 400 || response.status === 429)) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Please try again.");
      setStatus("idle");
      return;
    }
    // Fallback: the student's email app, with the report filled in.
    const email = grievanceEmail() ?? "oryzeninsights@gmail.com";
    const subject = `Oryzen Learn: ${KINDS.find((item) => item.id === kind)?.label ?? "Report"}`;
    const body = `${text.trim()}\n\n${page ? `Page: ${page}` : ""}`;
    window.location.href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    setStatus("sent");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-heading/30" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-title"
        data-testid="report-mistake"
        className="relative w-full max-w-md rounded-t-3xl border border-line bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="report-title" className="font-display text-lg text-heading">
            Report a mistake
          </h2>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-muted hover:bg-beige-2" aria-label="Close">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {status === "sent" ? (
          <div className="space-y-3">
            <p className={ui.success} role="status" data-testid="report-mistake-sent">
              Thank you! We read every report and fix what&apos;s wrong.
            </p>
            <button type="button" className={`${ui.primary} min-h-11 w-full`} onClick={onClose}>
              Done
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-sm text-muted">Oryzen Learn is in beta, so tell us when something is wrong. It helps every student.</p>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What kind of problem">
              {KINDS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="radio"
                  aria-checked={kind === item.id}
                  onClick={() => setKind(item.id)}
                  className={`min-h-10 rounded-full border px-3 text-xs font-semibold ${kind === item.id ? "border-accent bg-selected text-heading" : "border-line text-muted"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value.slice(0, 2000))}
              placeholder="What's wrong, and what should it say?"
              aria-label="Describe the mistake"
              className={ui.textarea}
              data-testid="report-mistake-text"
            />
            <label className="flex items-center gap-2 text-xs text-muted">
              <input type="checkbox" checked={includePage} onChange={(event) => setIncludePage(event.target.checked)} />
              Include the page I&apos;m on (no personal details are sent)
            </label>
            {error ? (
              <p className={ui.alert} role="alert">
                {error}
              </p>
            ) : null}
            <button
              type="button"
              disabled={text.trim().length < 5 || status === "sending"}
              onClick={() => void send()}
              className={`${ui.primary} min-h-11 w-full disabled:opacity-50`}
              data-testid="report-mistake-send"
            >
              {status === "sending" ? "Sending…" : "Send report"}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
