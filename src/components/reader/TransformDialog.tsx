"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { notifyAiHelpUsed } from "@/components/ai/AiHelpsLeft";
import { BookOpen, FileText, Library, X } from "lucide-react";
import type { AiGatewayExecutionResult } from "@/lib/ai/gateway";
import type { LocalPdfDocumentRecord } from "@/lib/reader/storage";
import { bookScope, chapterScope, pageScope, type StudyScope } from "@/lib/reader/study-scope";
import {
  editionFromLensRevision,
  SHEET_BOOK_MAX_CHARS,
  SHEET_CHAPTER_MAX_CHARS,
  readTransformEdition,
  scopeCandidateChunks,
  scopeSheetTitle,
  writeTransformEdition,
  type TransformChapterEdition,
} from "@/lib/reader/transform";

type SheetScopeKind = "page" | "chapter" | "book";

const SCOPE_CHOICES: Array<{ kind: SheetScopeKind; label: string; icon: typeof FileText }> = [
  { kind: "page", label: "This page", icon: FileText },
  { kind: "chapter", label: "This chapter", icon: BookOpen },
  { kind: "book", label: "Whole book", icon: Library },
];

/**
 * Revision sheet for the page, chapter or whole book the student picks (owner, 9 Dec 2026:
 * "all three options should be there, and the sheet should be made from the selected one").
 */
export default function TransformDialog({
  open,
  pdfDocument,
  activePage = 1,
  onClose,
}: {
  open: boolean;
  pdfDocument: LocalPdfDocumentRecord | null;
  /** The page the student is reading; "This page" and "This chapter" start from it. */
  activePage?: number;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<SheetScopeKind>("page");
  const [edition, setEdition] = useState<TransformChapterEdition | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [boundKey, setBoundKey] = useState(`${pdfDocument?.id ?? ""}:${activePage}`);
  const liveDocumentId = useRef(pdfDocument?.id ?? null);
  useEffect(() => {
    liveDocumentId.current = pdfDocument?.id ?? null;
  }, [pdfDocument?.id]);
  const key = `${pdfDocument?.id ?? ""}:${activePage}`;
  if (key !== boundKey) {
    setBoundKey(key);
    setEdition(null);
    setBusy(false);
    setProblem(null);
  }

  const scopes = useMemo(() => {
    const out: Record<SheetScopeKind, StudyScope | null> = { page: null, chapter: null, book: null };
    if (!pdfDocument) return out;
    out.page = pageScope(pdfDocument, activePage);
    // A revision sheet reads more of the chapter or book than a one-tap study answer.
    out.chapter = chapterScope(pdfDocument, activePage, SHEET_CHAPTER_MAX_CHARS);
    out.book = bookScope(pdfDocument, pdfDocument.title, SHEET_BOOK_MAX_CHARS);
    return out;
  }, [pdfDocument, activePage]);

  if (!open) return null;

  const scope = scopes[kind];
  const title = scope ? scopeSheetTitle(scope) : null;
  const savedAny = pdfDocument && title ? readTransformEdition(pdfDocument.id, title, undefined, pdfDocument.fileHash) : null;
  // Only sheets the study helper wrote are reused; a rough on-device one is made again.
  const saved = savedAny?.madeBy === "ai" ? savedAny : null;
  const shown = edition && edition.chapterTitle === title ? edition : null;

  const pick = (next: SheetScopeKind) => {
    setKind(next);
    setEdition(null);
    setProblem(null);
  };

  const generate = async () => {
    if (!pdfDocument || !scope || !title || busy) return;
    if (saved) {
      setEdition(saved);
      return;
    }
    setProblem(null);
    const chapterItem = { title, pageNumber: scope.pageNumber };
    setBusy(true);
    const requestedId = pdfDocument.id;
    try {
      const response = await fetch("/api/ai/lens", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: pdfDocument.id,
          documentHash: pdfDocument.fileHash,
          pageNumber: scope.pageNumber,
          sectionHeading: title,
          selectedText: scope.text,
          lensType: "high_yield_revision",
          activePageText: scope.text,
          candidateChunks: scopeCandidateChunks(pdfDocument, scope.pages),
        }),
      });
      const data = (await response.json().catch(() => ({}))) as Partial<AiGatewayExecutionResult> & { error?: string };
      if (liveDocumentId.current !== requestedId) return;
      if (!response.ok) {
        // Out of AI helps for today, the monthly limit, or signed out: say so plainly.
        setProblem(data.error || "The revision sheet couldn't be made just now. Please try again in a minute.");
        return;
      }
      notifyAiHelpUsed();
      const fromServer = data.payload && !data.payload.used_fallback
        ? editionFromLensRevision({
            documentId: pdfDocument.id,
            documentHash: pdfDocument.fileHash,
            chapter: chapterItem,
            payload: data.payload,
          })
        : null;
      if (!fromServer) {
        setProblem("The study helper couldn't write this sheet just now. Please try again in a minute.");
        return;
      }
      setEdition(writeTransformEdition(fromServer));
    } catch {
      if (liveDocumentId.current !== requestedId) return;
      setProblem("No connection. Please check your internet and try again.");
    } finally {
      if (liveDocumentId.current === requestedId) setBusy(false);
    }
  };

  const busyLabel = kind === "page" ? "Preparing this page…" : kind === "chapter" ? "Preparing this chapter…" : "Preparing the whole book…";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[color-mix(in_srgb,var(--heading)_28%,transparent)] p-4 sm:items-center"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Transform My Book"
        data-testid="transform-dialog"
        className="surface-card max-h-[min(40rem,calc(100vh-2rem))] w-full max-w-lg overflow-y-auto p-4"
      >
        <div className="mb-3 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted">Transform My Book</p>
            <h2 className="font-display text-lg text-heading">Revision sheet</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transform"
            className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl text-muted hover:bg-beige-2"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-sm leading-relaxed text-muted">Make a revision sheet from:</p>
        <div className="mt-3 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Revision sheet from">
          {SCOPE_CHOICES.map((choice) => {
            const Icon = choice.icon;
            const selected = kind === choice.kind;
            const available = Boolean(scopes[choice.kind]);
            return (
              <button
                key={choice.kind}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={!available}
                onClick={() => pick(choice.kind)}
                data-testid={`transform-scope-${choice.kind}`}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-2 text-xs font-semibold transition-colors disabled:opacity-40 ${
                  selected ? "border-accent bg-selected text-heading" : "border-line text-ink hover:bg-beige-2"
                }`}
              >
                <Icon className="h-5 w-5 text-accent" aria-hidden="true" />
                {choice.label}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-muted" data-testid="transform-scope-label">
          {scope
            ? kind === "page"
              ? `Page ${activePage}, the page you're reading.`
              : kind === "chapter"
                ? `${scope.label}${scope.pages.from !== scope.pages.to ? ` (pages ${scope.pages.from}–${scope.pages.to})` : ""}.`
                : `All ${pdfDocument?.pageCount ?? ""} pages, summed up.`
            : "This part has no readable text. Try another page."}
        </p>
        <button
          type="button"
          data-testid="transform-generate"
          disabled={!scope || busy}
          onClick={() => void generate()}
          className="btn-primary mt-4 w-full text-sm disabled:opacity-40"
        >
          {busy ? busyLabel : saved && !shown ? "Show revision sheet" : "Make revision sheet"}
        </button>
        <p className="mt-2 text-xs text-muted">Made from your book&apos;s own text. The original PDF is never changed.</p>
        {problem ? (
          <p className="mt-3 rounded-xl border border-danger/25 bg-danger-bg px-3 py-2 text-sm text-danger" role="alert" data-testid="transform-problem">
            {problem}
          </p>
        ) : null}
        {shown ? (
          <div data-testid="transform-edition" className="mt-4 space-y-3">
            <h3 className="font-display text-base text-heading">{shown.chapterTitle}</h3>
            <p className="text-sm leading-relaxed text-ink">{shown.summary}</p>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-accent">Key points</h4>
            <ul className="list-disc space-y-1 pl-5 text-sm text-ink">
              {shown.keyPoints.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            {shown.revisionTable && shown.revisionTable.length > 0 ? (
              <>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-accent">Remember</h4>
                <table className="w-full border-collapse text-left text-sm" data-testid="transform-table">
                  <tbody>
                    {shown.revisionTable.map((row) => (
                      <tr key={`${row.topic}-${row.remember}`} className="border-t border-line align-top">
                        <th scope="row" className="w-2/5 py-2 pr-3 font-semibold text-heading">{row.topic}</th>
                        <td className="py-2 text-ink">{row.remember}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            ) : null}
            {shown.memoryAid ? (
              <p className="rounded-xl bg-beige-2 px-3 py-2 text-sm text-ink" data-testid="transform-memory-aid">
                <span className="font-semibold text-heading">Memory aid: </span>
                {shown.memoryAid}
              </p>
            ) : null}
            <h4 className="text-xs font-semibold uppercase tracking-wide text-accent">Test yourself</h4>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-ink">
              {shown.selfCheck.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
    </div>
  );
}
