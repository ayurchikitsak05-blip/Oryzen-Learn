"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Flag, Share2, ThumbsUp, Trash2, Users, X } from "lucide-react";
import { StudyMarkdown } from "@/components/reader/StudyMarkdown";
import { ui } from "@/components/ui/classes";
import { SHARED_KIND_LABEL, type SharedBookNote, type SharedNoteKind } from "@/lib/shared-notes/types";
import { OwnNotesUpload, type NotePart } from "@/components/shared-notes/OwnNotesUpload";

/** Notes other students shared for this exact book file. Reading them costs no AI. */
export function useSharedNotes(fileHash: string | null | undefined) {
  // Kept with the book it belongs to, so another book's notes never show for a moment.
  const [state, setState] = useState<{ hash: string | null; notes: SharedBookNote[]; available: boolean }>({ hash: null, notes: [], available: false });
  const load = useCallback(() => {
    if (!fileHash) return;
    void fetch(`/api/shared-notes?hash=${encodeURIComponent(fileHash)}`, { credentials: "same-origin" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { notes?: SharedBookNote[] } | null) => {
        setState({ hash: fileHash, notes: data?.notes ?? [], available: Boolean(data) });
      })
      .catch(() => setState({ hash: fileHash, notes: [], available: false }));
  }, [fileHash]);
  useEffect(() => {
    load();
  }, [load]);
  const current = state.hash === fileHash;
  return { notes: current ? state.notes : [], available: current && state.available, reload: load };
}

async function post(body: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> {
  const response = await fetch("/api/shared-notes", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!response) return { ok: false, error: "No connection. Try again." };
  const data = (await response.json().catch(() => ({}))) as { error?: string };
  return response.ok ? { ok: true } : { ok: false, error: data.error ?? "That didn't work." };
}

/** "Notes for this book are already made — see them?" shown when a book opens. */
export function SharedNotesBanner({
  count,
  onOpen,
  onAddOwn,
}: {
  count: number;
  onOpen: () => void;
  /** "Have notes for this book? Share them and earn points" when nothing is shared yet. */
  onAddOwn?: () => void;
}) {
  if (count === 0) {
    if (!onAddOwn) return null;
    return (
      <div className="mx-3 my-2 flex items-center gap-3 rounded-2xl border border-line px-3 py-2" data-testid="shared-notes-invite">
        <Users className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-xs text-muted">Have your own notes for this book? Share them and earn points for free Pro days.</p>
        <button type="button" onClick={onAddOwn} className={`${ui.secondary} min-h-10 shrink-0 px-3 text-xs`} data-testid="shared-notes-add-own">
          Add my notes
        </button>
      </div>
    );
  }
  return (
    <div className="mx-3 my-2 flex items-center gap-3 rounded-2xl border border-accent/25 bg-beige-2 px-3 py-2" data-testid="shared-notes-banner">
      <Users className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
      <p className="min-w-0 flex-1 text-sm text-ink">
        Students who have this book shared <span className="font-semibold text-heading">{count}</span> note{count === 1 ? "" : "s"}. Read them free.
      </p>
      <button type="button" onClick={onOpen} className={`${ui.primary} min-h-10 shrink-0 px-3`} data-testid="shared-notes-open">
        See notes
      </button>
    </div>
  );
}

/** List of shared notes, grouped by chapter or pages, with a reading view. */
export function SharedNotesPanel({
  notes,
  onClose,
  onChanged,
  onOpenPage,
  initialOpenId = null,
  upload,
  startInUpload = false,
}: {
  notes: SharedBookNote[];
  onClose: () => void;
  onChanged: () => void;
  onOpenPage?: (page: number) => void;
  initialOpenId?: string | null;
  /** Lets the student add their own notes for this book (5 Dec 2026). */
  upload?: { fileHash: string; bookTitle: string; parts: NotePart[] };
  startInUpload?: boolean;
}) {
  const [openId, setOpenId] = useState<string | null>(initialOpenId);
  const [uploading, setUploading] = useState(Boolean(upload) && startInUpload);
  const [earned, setEarned] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const open = notes.find((note) => note.id === openId) ?? null;
  const groups = useMemo(() => {
    const map = new Map<string, SharedBookNote[]>();
    for (const note of notes) map.set(note.scopeLabel, [...(map.get(note.scopeLabel) ?? []), note]);
    return [...map.entries()];
  }, [notes]);

  useEffect(() => {
    if (open && !open.mine) void post({ action: "react", noteId: open.id, reaction: "view" });
  }, [open]);

  const react = async (reaction: "helpful" | "report") => {
    if (!open) return;
    const result = await post({ action: "react", noteId: open.id, reaction });
    setMessage(result.ok ? (reaction === "helpful" ? "Thanks! The author will see it helped." : "Thanks. We'll check this note.") : result.error ?? "");
    if (result.ok) onChanged();
  };

  const remove = async () => {
    if (!open) return;
    const result = await post({ action: "delete", noteId: open.id });
    if (result.ok) {
      setOpenId(null);
      onChanged();
    } else setMessage(result.error ?? "");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-heading/30" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="shared-notes-title"
        data-testid="shared-notes-panel"
        className="relative flex max-h-[90vh] w-full max-w-xl flex-col rounded-t-3xl border border-line bg-surface shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between gap-2 border-b border-line p-4">
          {open ? (
            <button type="button" onClick={() => { setOpenId(null); setMessage(""); }} className="inline-flex items-center gap-1 text-sm text-muted">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All notes
            </button>
          ) : (
            <h2 id="shared-notes-title" className="font-display text-lg text-heading">
              Notes shared for this book
            </h2>
          )}
          <button type="button" onClick={onClose} className="rounded-full p-2 text-muted hover:bg-beige-2" aria-label="Close">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto p-4">
          {uploading && upload ? (
            <OwnNotesUpload
              fileHash={upload.fileHash}
              bookTitle={upload.bookTitle}
              parts={upload.parts}
              onCancel={() => setUploading(false)}
              onShared={(points) => {
                setUploading(false);
                setEarned(points);
                onChanged();
              }}
            />
          ) : open ? (
            <article data-testid="shared-note-reader">
              <p className="text-xs text-muted">
                {SHARED_KIND_LABEL[open.kind]} · {open.scopeLabel} · by {open.authorName}
              </p>
              <h3 className="mt-1 font-display text-xl text-heading">{open.title}</h3>
              <div className="mt-3">
                <StudyMarkdown markdown={open.body} />
              </div>
              {message ? (
                <p className={`${ui.notice} mt-3`} role="status">
                  {message}
                </p>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                {onOpenPage ? (
                  <button type="button" className={`${ui.secondary} min-h-10`} onClick={() => onOpenPage(open.pageFrom)}>
                    Go to page {open.pageFrom}
                  </button>
                ) : null}
                {open.mine ? (
                  <button type="button" className={`${ui.ghost} min-h-10`} onClick={() => void remove()} data-testid="shared-note-remove">
                    <Trash2 className="h-4 w-4" aria-hidden="true" /> Stop sharing
                  </button>
                ) : (
                  <>
                    <button type="button" className={`${ui.ghost} min-h-10`} onClick={() => void react("helpful")} data-testid="shared-note-helpful">
                      <ThumbsUp className="h-4 w-4" aria-hidden="true" /> Helpful
                    </button>
                    <button type="button" className={`${ui.ghost} min-h-10`} onClick={() => void react("report")} data-testid="shared-note-report">
                      <Flag className="h-4 w-4" aria-hidden="true" /> Report
                    </button>
                  </>
                )}
              </div>
            </article>
          ) : (
            <>
              {earned !== null ? (
                <p className={`${ui.success} mb-3`} role="status" data-testid="own-notes-shared">
                  Your notes are shared{earned > 0 ? `: +${earned} points!` : "."} You&apos;ll get more points each time a student finds them helpful.
                </p>
              ) : null}
              {upload ? (
                <button type="button" onClick={() => setUploading(true)} className={`${ui.secondary} mb-3 min-h-10 w-full`} data-testid="shared-notes-upload">
                  + Add my own notes (earn points)
                </button>
              ) : null}
              {notes.length === 0 ? (
            <p className={ui.empty}>No notes shared for this book yet. Make chapter notes and share them to help others.</p>
          ) : (
            <div className="space-y-4">
              {groups.map(([label, items]) => (
                <section key={label}>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</h3>
                  <ul className="mt-2 space-y-2">
                    {items.map((note) => (
                      <li key={note.id}>
                        <button
                          type="button"
                          onClick={() => setOpenId(note.id)}
                          className="card-soft flex w-full flex-col gap-0.5 p-3 text-left hover:bg-beige-2"
                          data-testid="shared-note-item"
                        >
                          <span className="font-semibold text-heading">{note.title}</span>
                          <span className="text-xs text-muted">
                            {SHARED_KIND_LABEL[note.kind]} · by {note.authorName}
                            {note.helpful > 0 ? ` · ${note.helpful} found it helpful` : ""}
                            {note.mine ? " · shared by you" : ""}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}

const NICKNAME_KEY = "oryzen_share_nickname_v1";

/** "Share with students who have this book" under an answer. */
export function ShareToBook({
  target,
  kind,
  title,
  body,
  onShared,
}: {
  target: { fileHash: string; bookTitle: string; scopeLabel: string; pageFrom: number; pageTo: number };
  kind: SharedNoteKind;
  title: string;
  body: string;
  onShared?: () => void;
}) {
  const [step, setStep] = useState<"idle" | "confirm" | "sending" | "done">("idle");
  const [nickname, setNickname] = useState(() => {
    try {
      return window.localStorage.getItem(NICKNAME_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [error, setError] = useState("");
  if (body.trim().length < 20) return null;

  const share = async () => {
    setStep("sending");
    setError("");
    try {
      window.localStorage.setItem(NICKNAME_KEY, nickname.trim());
    } catch {
      // Private mode: the nickname just isn't remembered.
    }
    const result = await post({ action: "share", kind, title, body, authorName: nickname, ...target });
    if (result.ok) {
      setStep("done");
      onShared?.();
    } else {
      setError(result.error ?? "");
      setStep("confirm");
    }
  };

  if (step === "done") {
    return (
      <p className={ui.success} role="status" data-testid="share-to-book-done">
        Shared! Students who have this book can now read it free.
      </p>
    );
  }
  if (step === "idle") {
    return (
      <button type="button" onClick={() => setStep("confirm")} className={`${ui.secondary} min-h-10`} data-testid="share-to-book">
        <Share2 className="h-4 w-4" aria-hidden="true" /> Share with students who have this book
      </button>
    );
  }
  return (
    <div className="space-y-2 rounded-2xl border border-line bg-beige-2 p-3" data-testid="share-to-book-confirm">
      <p className="text-sm text-ink">
        Only students who upload this <span className="font-semibold">same book file</span> will see it. Your email and name stay private.
      </p>
      <label className="block text-xs text-muted">
        Show me as (optional nickname)
        <input
          value={nickname}
          onChange={(event) => setNickname(event.target.value.slice(0, 40))}
          placeholder="A student"
          className="field-input mt-1 min-h-10 w-full text-sm"
          data-testid="share-to-book-nickname"
        />
      </label>
      {error ? (
        <p className={ui.alert} role="alert">
          {error}
        </p>
      ) : null}
      <div className="flex gap-2">
        <button type="button" disabled={step === "sending"} onClick={() => void share()} className={`${ui.primary} min-h-10`} data-testid="share-to-book-send">
          {step === "sending" ? "Sharing…" : "Share"}
        </button>
        <button type="button" onClick={() => setStep("idle")} className={`${ui.ghost} min-h-10`}>
          Cancel
        </button>
      </div>
    </div>
  );
}
