import { readPrivateString, writePrivateString } from "@/lib/privacy/account-vault";
import type { AiLensResponsePayload } from "@/lib/ai/gateway";
import { excerptForDisplay, extractKeyPhrases, splitPassageSentences } from "@/lib/ai/lens-compose";
import type { CitationReadyChunk } from "@/lib/reader/extractor";
import type { LocalPdfChapterItem, LocalPdfDocumentRecord } from "@/lib/reader/storage";

export const TRANSFORM_CACHE_STORAGE_KEY = "oryzen_transform_v1";
export const TRANSFORM_EDITION = "revision_sheet" as const;
export const TRANSFORM_CHAPTER_MAX_CHARS = 4000;
export const TRANSFORM_CHAPTER_MAX_CHUNKS = 8;

export type TransformEdition = typeof TRANSFORM_EDITION;

export interface TransformChapterEdition {
  documentId: string;
  documentHash?: string;
  chapterTitle: string;
  pageNumber: number;
  edition: TransformEdition;
  summary: string;
  keyPoints: string[];
  selfCheck: string[];
  /** Topic / remember rows and a memory aid, when the study helper wrote them. */
  revisionTable?: Array<{ topic: string; remember: string }>;
  memoryAid?: string;
  /** "ai" for a sheet the study helper wrote; older or on-device sheets have no value. */
  madeBy?: "ai";
  createdAt: string;
}

/** Sizes of the text sent for a revision sheet: more than a one-tap study answer. */
export const SHEET_CHAPTER_MAX_CHARS = 9000;
export const SHEET_BOOK_MAX_CHARS = 14000;

function cacheKey(
  documentHashOrId: string,
  chapterTitle: string,
  edition: TransformEdition
) {
  return `${documentHashOrId}::${chapterTitle}::${edition}`;
}

function readCacheMap(): Record<string, TransformChapterEdition> {
  if (typeof window === "undefined") return {};
  try {
    const raw = readPrivateString(TRANSFORM_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, TransformChapterEdition>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

export function listTransformChapters(
  document: Pick<LocalPdfDocumentRecord, "chapters" | "chunks" | "pageCount">
): LocalPdfChapterItem[] {
  if (document.chapters.length > 0) return document.chapters;
  const first = document.chunks[0];
  return [
    {
      title: first?.section_heading || "Opening pages",
      pageNumber: first?.page_number ?? 1,
    },
  ];
}

export function chunksForChapter(
  document: Pick<LocalPdfDocumentRecord, "chapters" | "chunks" | "pageCount">,
  chapter: LocalPdfChapterItem
): CitationReadyChunk[] {
  const chapters = listTransformChapters(document);
  const index = chapters.findIndex(
    (item) => item.title === chapter.title && item.pageNumber === chapter.pageNumber
  );
  const start = chapter.pageNumber;
  const next = index >= 0 ? chapters[index + 1] : undefined;
  const end = next ? next.pageNumber : document.pageCount + 1;
  const scoped = document.chunks.filter(
    (chunk) => chunk.page_number >= start && chunk.page_number < end
  );
  return scoped.length > 0
    ? scoped
    : document.chunks.filter((chunk) => chunk.section_heading === chapter.title);
}

export function boundChapterSlice(
  chunks: CitationReadyChunk[],
  maxChars = TRANSFORM_CHAPTER_MAX_CHARS
): {
  selectedText: string;
  candidateChunks: CitationReadyChunk[];
} {
  const limited = chunks.slice(0, TRANSFORM_CHAPTER_MAX_CHUNKS);
  const used: CitationReadyChunk[] = [];
  let text = "";
  for (const chunk of limited) {
    const next = text ? `${text}\n\n${chunk.text}` : chunk.text;
    if (used.length > 0 && next.length > maxChars) break;
    text = next.slice(0, maxChars);
    used.push(chunk);
  }
  return { selectedText: text, candidateChunks: used };
}

export function composeChapterRevisionSheet(params: {
  documentId: string;
  documentHash?: string;
  chapter: LocalPdfChapterItem;
  chunks: CitationReadyChunk[];
}): TransformChapterEdition {
  const { selectedText } = boundChapterSlice(params.chunks);
  const sentences = splitPassageSentences(selectedText);
  const phrases = extractKeyPhrases(selectedText, 4);
  const summary = excerptForDisplay(
    sentences[0] ?? (selectedText || params.chapter.title),
    220
  );
  return {
    documentId: params.documentId,
    documentHash: params.documentHash,
    chapterTitle: params.chapter.title,
    pageNumber: params.chapter.pageNumber,
    edition: TRANSFORM_EDITION,
    summary,
    keyPoints: [
      excerptForDisplay(sentences[0] ?? phrases[0] ?? params.chapter.title, 140),
      excerptForDisplay(sentences[1] ?? phrases[1] ?? "Restate the chapter claim.", 140),
      excerptForDisplay(sentences[2] ?? phrases[2] ?? "Name one supporting term.", 140),
    ],
    selfCheck: [
      `In one sentence, what does “${params.chapter.title}” claim?`,
      `What would count as a faithful example using only this chapter’s pages?`,
    ],
    createdAt: new Date().toISOString(),
  };
}

export function editionFromLensRevision(params: {
  documentId: string;
  documentHash?: string;
  chapter: LocalPdfChapterItem;
  payload: Pick<AiLensResponsePayload, "revision" | "key_points">;
}): TransformChapterEdition | null {
  const revision = params.payload.revision;
  if (!revision?.quickSummary) return null;
  return {
    documentId: params.documentId,
    documentHash: params.documentHash,
    chapterTitle: params.chapter.title,
    pageNumber: params.chapter.pageNumber,
    edition: TRANSFORM_EDITION,
    summary: revision.quickSummary,
    keyPoints:
      revision.keyPoints.length > 0
        ? revision.keyPoints.slice(0, 10)
        : (params.payload.key_points ?? []).slice(0, 6),
    selfCheck:
      revision.examPractice.length > 0
        ? revision.examPractice.slice(0, 6)
        : [`In one sentence, what does “${params.chapter.title}” claim?`],
    revisionTable: (revision.revisionTable ?? [])
      .filter((row) => row?.topic && row?.remember)
      .slice(0, 10),
    memoryAid: revision.memoryAid?.trim() || undefined,
    madeBy: "ai",
    createdAt: new Date().toISOString(),
  };
}

function lookupEdition(
  map: Record<string, TransformChapterEdition>,
  documentId: string,
  chapterTitle: string,
  edition: TransformEdition,
  documentHash?: string
): TransformChapterEdition | null {
  if (documentHash && map[cacheKey(documentHash, chapterTitle, edition)]) {
    return map[cacheKey(documentHash, chapterTitle, edition)];
  }
  return map[cacheKey(documentId, chapterTitle, edition)] ?? null;
}

export function readTransformEdition(
  documentId: string,
  chapterTitle: string,
  edition: TransformEdition = TRANSFORM_EDITION,
  documentHash?: string
): TransformChapterEdition | null {
  return lookupEdition(readCacheMap(), documentId, chapterTitle, edition, documentHash);
}

export function writeTransformEdition(edition: TransformChapterEdition): TransformChapterEdition {
  if (typeof window !== "undefined") {
    try {
      const map = readCacheMap();
      const key = edition.documentHash
        ? cacheKey(edition.documentHash, edition.chapterTitle, edition.edition)
        : cacheKey(edition.documentId, edition.chapterTitle, edition.edition);
      map[key] = edition;
      writePrivateString(TRANSFORM_CACHE_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Memory-less environments still return the composed sheet.
    }
  }
  return edition;
}

export function countTransformedChapters(
  documentId: string,
  chapters: LocalPdfChapterItem[],
  edition: TransformEdition = TRANSFORM_EDITION,
  documentHash?: string
): number {
  const map = readCacheMap();
  return chapters.filter((chapter) =>
    Boolean(lookupEdition(map, documentId, chapter.title, edition, documentHash))
  ).length;
}

/** Name of a revision sheet for a page, chapter or whole-book scope (also its cache key). */
export function scopeSheetTitle(scope: { kind: string; label: string; pages: { from: number; to: number } }): string {
  if (scope.kind === "page") return `Page ${scope.pages.from}`;
  if (scope.kind === "book") return `Whole book: ${scope.label}`;
  return scope.label;
}

/** The book's own passages inside the scope's pages, for the answer's citations. */
export function scopeCandidateChunks(
  document: Pick<LocalPdfDocumentRecord, "chunks">,
  pages: { from: number; to: number }
): CitationReadyChunk[] {
  const inside = document.chunks.filter((chunk) => chunk.page_number >= pages.from && chunk.page_number <= pages.to);
  if (inside.length <= TRANSFORM_CHAPTER_MAX_CHUNKS) return inside;
  // Spread the picks across the range so a long chapter or book isn't only its first pages.
  const step = inside.length / TRANSFORM_CHAPTER_MAX_CHUNKS;
  return Array.from({ length: TRANSFORM_CHAPTER_MAX_CHUNKS }, (_, index) => inside[Math.floor(index * step)]);
}

/** A revision sheet made on the device, used when the study helper can't answer. */
export function composeScopeRevisionSheet(params: {
  documentId: string;
  documentHash?: string;
  title: string;
  pageNumber: number;
  text: string;
}): TransformChapterEdition {
  const text = params.text.slice(0, TRANSFORM_CHAPTER_MAX_CHARS * 2);
  const sentences = splitPassageSentences(text);
  const phrases = extractKeyPhrases(text, 4);
  return {
    documentId: params.documentId,
    documentHash: params.documentHash,
    chapterTitle: params.title,
    pageNumber: params.pageNumber,
    edition: TRANSFORM_EDITION,
    summary: excerptForDisplay(sentences[0] ?? (text || params.title), 220),
    keyPoints: [
      excerptForDisplay(sentences[0] ?? phrases[0] ?? params.title, 140),
      excerptForDisplay(sentences[1] ?? phrases[1] ?? "Restate the main idea in your own words.", 140),
      excerptForDisplay(sentences[2] ?? phrases[2] ?? "Name one supporting term.", 140),
    ],
    selfCheck: [
      `In one sentence, what is “${params.title}” about?`,
      "Give one example using only these pages.",
    ],
    createdAt: new Date().toISOString(),
  };
}
