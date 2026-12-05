"use client";

import React from "react";
import {
  BookMarked,
  BookOpen,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  Library,
  ListChecks,
  Lightbulb,
  Sparkles,
  X,
} from "lucide-react";
import type { ReaderStudyLens } from "@/components/reader/StudyWorkspace";
import type { StudyScope, StudyScopeKind } from "@/lib/reader/study-scope";
import { SHARED_KIND_LABEL, type SharedBookNote } from "@/lib/shared-notes/types";

/**
 * "Study without selecting" (owner, 29 Nov 2026). A visible bar to pick This page, This
 * chapter or Whole book, and a sheet of plainly named choices. Students don't have to drag
 * a selection across the PDF any more.
 */
export function StudyScopeBar({
  disabled,
  onPick,
}: {
  disabled?: boolean;
  onPick: (kind: Exclude<StudyScopeKind, "paragraph">) => void;
}) {
  const chip =
    "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-line bg-surface px-2 text-[13px] font-semibold text-heading hover:bg-beige-2 disabled:opacity-50";
  return (
    <section
      data-testid="study-scope-bar"
      aria-label="Study without selecting"
      className="border-b border-line bg-canvas px-3 py-2"
    >
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">Study without selecting</p>
      <div className="grid grid-cols-3 gap-2 sm:max-w-md">
        <button type="button" disabled={disabled} className={chip} onClick={() => onPick("page")} data-testid="study-scope-page">
          <FileText className="h-4 w-4 text-accent" aria-hidden="true" />
          This page
        </button>
        <button type="button" disabled={disabled} className={chip} onClick={() => onPick("chapter")} data-testid="study-scope-chapter">
          <BookOpen className="h-4 w-4 text-accent" aria-hidden="true" />
          Chapter
        </button>
        <button type="button" disabled={disabled} className={chip} onClick={() => onPick("book")} data-testid="study-scope-book">
          <Library className="h-4 w-4 text-accent" aria-hidden="true" />
          Whole book
        </button>
      </div>
      <p className="mt-1.5 text-xs text-muted">
        Tip: tap any word for its meaning, then “Study this paragraph”.
      </p>
    </section>
  );
}

export interface StudyChoice {
  lens: ReaderStudyLens;
  title: string;
  hint: string;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

export function studyChoicesFor(kind: StudyScopeKind): StudyChoice[] {
  const summaryTitle =
    kind === "book" ? "Book summary" : kind === "chapter" ? "Chapter notes" : "Revision notes";
  const summary: StudyChoice = {
    lens: "high_yield_revision",
    title: summaryTitle,
    hint: kind === "book" ? "The whole book in short, with key points" : "Key points, ready to revise",
    icon: ListChecks,
  };
  const explain: StudyChoice = { lens: "explain", title: "Explain simply", hint: "In plain, easy words", icon: Lightbulb };
  const illustrate: StudyChoice = { lens: "illustrative", title: "Illustrate", hint: "A diagram or picture to see it", icon: ImageIcon };
  const story: StudyChoice = { lens: "story", title: "Story", hint: "Remember it as a short story", icon: Sparkles };
  const test: StudyChoice = { lens: "test_me", title: "Test me", hint: "A few quick questions", icon: HelpCircle };
  const save: StudyChoice = { lens: "save_passage", title: "Save to My Notes", hint: "Keep this text in your notes", icon: BookMarked };
  if (kind === "book" || kind === "chapter") return [summary, explain, illustrate, story, test];
  return [explain, illustrate, story, summary, test, save];
}

export function StudySheet({
  scope,
  busy,
  onChoose,
  onClose,
  existing = [],
  onOpenExisting,
}: {
  scope: StudyScope;
  busy?: boolean;
  onChoose: (lens: ReaderStudyLens) => void;
  onClose: () => void;
  /** Notes other students already shared for exactly these pages (free to read). */
  existing?: SharedBookNote[];
  onOpenExisting?: (noteId: string) => void;
}) {
  const choices = studyChoicesFor(scope.kind);
  const pages =
    scope.kind === "paragraph" || scope.pages.from === scope.pages.to
      ? `Page ${scope.pageNumber}`
      : `Pages ${scope.pages.from}–${scope.pages.to}`;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="presentation">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-heading/30" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="study-sheet-title"
        data-testid="study-sheet"
        data-scope={scope.kind}
        className="relative w-full max-w-lg rounded-t-3xl border border-line bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Study · {pages}</p>
            <h2 id="study-sheet-title" className="truncate font-display text-xl text-heading">
              {scope.label}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-muted hover:bg-beige-2" aria-label="Close">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <p className="mt-2 line-clamp-3 rounded-xl bg-beige-2 px-3 py-2 text-sm text-ink" data-testid="study-sheet-preview">
          {scope.text}
        </p>
        {existing.length > 0 && onOpenExisting ? (
          <div className="mt-3 rounded-2xl border border-success/30 bg-success-bg p-3" data-testid="study-sheet-existing">
            <p className="text-sm font-semibold text-success">Already made by students who have this book. Read free:</p>
            <ul className="mt-2 space-y-1">
              {existing.slice(0, 4).map((note) => (
                <li key={note.id}>
                  <button type="button" onClick={() => onOpenExisting(note.id)} className="text-left text-sm text-heading underline-offset-4 hover:underline" data-testid="study-sheet-existing-item">
                    {SHARED_KIND_LABEL[note.kind]}: {note.title}
                    <span className="text-xs text-muted"> · by {note.authorName}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="mt-3 grid grid-cols-2 gap-2">
          {choices.map((choice, index) => {
            const Icon = choice.icon;
            const lead = index === 0;
            return (
              <button
                key={choice.lens}
                type="button"
                disabled={busy}
                onClick={() => onChoose(choice.lens)}
                data-testid={`study-choice-${choice.lens}`}
                className={`flex min-h-16 items-start gap-2 rounded-2xl border p-3 text-left disabled:opacity-60 ${
                  lead ? "col-span-2 border-accent bg-heading text-canvas" : "border-line bg-surface text-heading hover:bg-beige-2"
                }`}
              >
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${lead ? "" : "text-accent"}`} aria-hidden={true} />
                <span>
                  <span className="block text-sm font-semibold">{choice.title}</span>
                  <span className={`block text-xs ${lead ? "opacity-80" : "text-muted"}`}>{choice.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted">Every answer can be saved to My Notes. Answers you&apos;ve made before open instantly.</p>
      </section>
    </div>
  );
}
