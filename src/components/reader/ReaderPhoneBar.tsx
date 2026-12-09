"use client";

import React, { useState } from "react";
import {
  BookOpen,
  BookPlus,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  FileText,
  FileUp,
  LayoutGrid,
  Library,
  List,
  Maximize2,
  MessageCircleQuestion,
  MoreHorizontal,
  NotebookPen,
  RotateCcw,
  Sparkles,
  Users,
  WandSparkles,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

/**
 * The reader's toolbar on phones (owner, 9 Dec 2026: "make it appropriate for phone"). One slim
 * row: book name, page arrows, Study and More. Everything else lives in the More sheet, and the
 * study choices in the Study sheet. Laptops and tablets keep the full toolbar.
 */
export interface ReaderPhoneBarProps {
  ready: boolean;
  hidden: boolean;
  title: string;
  page: number;
  totalPages: number;
  documents: Array<{ id: string; title: string }>;
  activeId: string | null;
  bookmarked: boolean;
  fitMode: string;
  sharedCount: number;
  canAddOwnNotes: boolean;
  onPrev: () => void;
  onNext: () => void;
  onOpenFile: () => void;
  onSwitch: (id: string) => void;
  onContents: () => void;
  onPages: () => void;
  onNotes: () => void;
  onBookmark: () => void;
  onTransform: () => void;
  onAsk: () => void;
  onFit: (mode: "page" | "width") => void;
  onZoom: (delta: number) => void;
  onResetZoom: () => void;
  onFullscreen: () => void;
  onStudy: (kind: "page" | "chapter" | "book") => void;
  onSharedNotes: () => void;
  onAddOwnNotes: () => void;
}

function Sheet({ title, onClose, children, testId }: { title: string; onClose: () => void; children: React.ReactNode; testId: string }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:hidden">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-heading/30" onClick={onClose} />
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        data-testid={testId}
        className="relative max-h-[85vh] w-full overflow-y-auto rounded-t-3xl border border-line bg-surface p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl"
      >
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" aria-hidden="true" />
        <div className="mb-2 flex items-center justify-between">
          <h2 className="font-display text-lg text-heading">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-muted" aria-label="Close">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function Item({
  icon: Icon,
  label,
  onClick,
  disabled,
  active,
  testId,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      data-testid={testId}
      className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border px-1 text-center text-xs font-semibold disabled:opacity-40 ${
        active ? "border-accent bg-selected text-heading" : "border-line bg-surface text-heading"
      }`}
    >
      <Icon className="h-5 w-5 text-accent" />
      {label}
    </button>
  );
}

export function ReaderPhoneBar(props: ReaderPhoneBarProps) {
  const [sheet, setSheet] = useState<"none" | "more" | "study">("none");
  const close = () => setSheet("none");
  const run = (action: () => void) => () => {
    close();
    action();
  };

  return (
    <>
      <div
        data-testid="reader-phone-bar"
        data-hidden={props.hidden}
        className={`flex shrink-0 items-center gap-1 border-b border-line bg-canvas px-2 transition-[margin,opacity] duration-200 sm:hidden ${
          props.hidden ? "pointer-events-none -mt-12 h-12 opacity-0" : "h-12 opacity-100"
        }`}
      >
        <button
          type="button"
          onClick={() => (props.ready ? setSheet("more") : props.onOpenFile())}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 rounded-xl px-1.5 text-left text-sm font-semibold text-heading"
          data-testid="reader-phone-title"
        >
          {props.ready ? null : <FileUp className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />}
          <span className="truncate">{props.ready ? props.title : "Open a PDF"}</span>
        </button>
        <button type="button" aria-label="Previous page" disabled={!props.ready || props.page <= 1} onClick={props.onPrev} className="inline-flex h-11 w-8 items-center justify-center rounded-lg text-heading disabled:opacity-30">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <span className="min-w-[2.5rem] text-center text-xs font-medium tabular-nums text-muted" data-testid="reader-phone-page">
          {props.ready ? `${props.page}/${props.totalPages}` : "—"}
        </span>
        <button type="button" aria-label="Next page" disabled={!props.ready || props.page >= props.totalPages} onClick={props.onNext} className="inline-flex h-11 w-8 items-center justify-center rounded-lg text-heading disabled:opacity-30">
          <ChevronRight className="h-5 w-5" />
        </button>
        <button
          type="button"
          disabled={!props.ready}
          onClick={() => setSheet("study")}
          className="inline-flex min-h-9 items-center gap-1 rounded-full bg-heading px-3 text-xs font-semibold disabled:opacity-40"
          style={{ color: "var(--bg)" }}
          data-testid="reader-phone-study"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Study
        </button>
        {props.ready ? (
          // Owner, 9 Dec 2026: adding a book must be visible on the reading screen, not inside ⋯.
          <button
            type="button"
            aria-label="Add a book"
            onClick={props.onOpenFile}
            className="inline-flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-lg text-accent"
            data-testid="reader-phone-add-book"
          >
            <BookPlus className="h-5 w-5" aria-hidden="true" />
            <span className="text-[10px] font-semibold leading-none">Add</span>
          </button>
        ) : null}
        <button type="button" aria-label="More" onClick={() => setSheet("more")} className="relative inline-flex h-11 w-9 items-center justify-center rounded-lg text-heading" data-testid="reader-phone-more">
          <MoreHorizontal className="h-5 w-5" />
          {props.sharedCount > 0 ? <span className="absolute right-2 top-2.5 h-2 w-2 rounded-full bg-accent" aria-hidden="true" /> : null}
        </button>
      </div>

      {sheet === "study" ? (
        <Sheet title="What do you want to study?" onClose={close} testId="reader-phone-study-sheet">
          <div className="grid gap-2">
            {(
              [
                ["page", FileText, "This page", `Page ${props.page}: explain, illustrate, story, notes or test`],
                ["chapter", BookOpen, "This chapter", "Chapter notes, simple explanation, story or a test"],
                ["book", Library, "Whole book", "A short summary of the whole book, or a test"],
              ] as const
            ).map(([kind, Icon, label, hint]) => (
              <button
                key={kind}
                type="button"
                onClick={run(() => props.onStudy(kind))}
                className="flex min-h-16 items-center gap-3 rounded-2xl border border-line px-3 text-left"
                data-testid={`reader-phone-study-${kind}`}
              >
                <Icon className="h-6 w-6 shrink-0 text-accent" />
                <span>
                  <span className="block text-sm font-semibold text-heading">{label}</span>
                  <span className="block text-xs text-muted">{hint}</span>
                </span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">Tip: tap any word for its meaning, then “Study this paragraph”.</p>
        </Sheet>
      ) : null}

      {sheet === "more" ? (
        <Sheet title="Book tools" onClose={close} testId="reader-phone-more-sheet">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">This book</p>
          <div className="grid grid-cols-3 gap-2">
            <Item icon={List} label="Contents" disabled={!props.ready} onClick={run(props.onContents)} testId="reader-phone-contents" />
            <Item icon={LayoutGrid} label="Pages" disabled={!props.ready} onClick={run(props.onPages)} />
            <Item icon={Bookmark} label={props.bookmarked ? "Bookmarked" : "Bookmark"} active={props.bookmarked} disabled={!props.ready} onClick={run(props.onBookmark)} />
            <Item icon={NotebookPen} label="My notes" disabled={!props.ready} onClick={run(props.onNotes)} />
            <Item icon={MessageCircleQuestion} label="Ask my book" disabled={!props.ready} onClick={run(props.onAsk)} />
            <Item icon={WandSparkles} label="Revision sheet" disabled={!props.ready} onClick={run(props.onTransform)} />
            {props.sharedCount > 0 ? (
              <Item icon={Users} label={`Shared notes (${props.sharedCount})`} disabled={!props.ready} onClick={run(props.onSharedNotes)} testId="reader-phone-shared" />
            ) : null}
            {props.canAddOwnNotes ? <Item icon={Users} label="Add my notes" disabled={!props.ready} onClick={run(props.onAddOwnNotes)} /> : null}
          </div>
          <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-muted">View</p>
          <div className="grid grid-cols-3 gap-2">
            <Item icon={FileText} label="Fit page" active={props.fitMode === "page"} disabled={!props.ready} onClick={run(() => props.onFit("page"))} />
            <Item icon={FileText} label="Fit width" active={props.fitMode === "width"} disabled={!props.ready} onClick={run(() => props.onFit("width"))} />
            <Item icon={Maximize2} label="Full screen" disabled={!props.ready} onClick={run(props.onFullscreen)} />
            <Item icon={ZoomOut} label="Smaller" disabled={!props.ready} onClick={() => props.onZoom(-0.15)} />
            <Item icon={ZoomIn} label="Bigger" disabled={!props.ready} onClick={() => props.onZoom(0.15)} />
            <Item icon={RotateCcw} label="Reset zoom" disabled={!props.ready} onClick={run(props.onResetZoom)} />
          </div>
          <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-muted">Books</p>
          <div className="space-y-1">
            {props.documents.map((doc) => (
              <button
                key={doc.id}
                type="button"
                onClick={run(() => props.onSwitch(doc.id))}
                className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-sm ${doc.id === props.activeId ? "bg-selected font-semibold text-heading" : "text-ink"}`}
              >
                <BookOpen className="h-4 w-4 shrink-0 text-muted" />
                <span className="truncate">{doc.title}</span>
              </button>
            ))}
            <button type="button" onClick={run(props.onOpenFile)} className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-left text-sm font-semibold text-accent" data-testid="reader-phone-open">
              <FileUp className="h-4 w-4 shrink-0" /> Open another PDF
            </button>
          </div>
        </Sheet>
      ) : null}
    </>
  );
}
