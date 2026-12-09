import type { CitationReadyChunk } from "@/lib/reader/extractor";
import type { LocalPdfDocumentRecord } from "@/lib/reader/storage";

/**
 * "Study without selecting" (owner, 29 Nov 2026): a student can study a paragraph, a page,
 * a chapter or the whole book with one tap, instead of dragging a selection over the PDF.
 * The text sent to the study helper is kept small, so one tap never costs more than one
 * normal study answer.
 */
export type StudyScopeKind = "paragraph" | "page" | "chapter" | "book";

export interface StudyScope {
  kind: StudyScopeKind;
  /** Shown to the student: "This paragraph", "Page 4", "Chapter: Work and Energy". */
  label: string;
  text: string;
  pageNumber: number;
  /** Pages covered, for the label. */
  pages: { from: number; to: number };
}

export const PARAGRAPH_MAX_CHARS = 1500;
export const PAGE_MAX_CHARS = 3500;
export const CHAPTER_MAX_CHARS = 5000;
export const BOOK_MAX_CHARS = 6000;

const compact = (text: string) => text.replace(/\s+/g, " ").trim();

/** Sentences with their start offsets in `text`. */
export function sentencesWithOffsets(text: string): Array<{ start: number; end: number; text: string }> {
  const out: Array<{ start: number; end: number; text: string }> = [];
  const pattern = /[^.!?]+(?:[.!?]+["')\]]*|$)/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (!match[0].trim()) {
      if (match[0].length === 0) pattern.lastIndex += 1;
      continue;
    }
    const lead = match[0].length - match[0].trimStart().length;
    out.push({ start: match.index + lead, end: match.index + match[0].length, text: match[0].trim() });
  }
  return out;
}

/** The sentence that contains `offset`. */
export function sentenceAround(text: string, offset: number): string {
  const sentences = sentencesWithOffsets(text);
  const hit = sentences.find((item) => offset >= item.start && offset < item.end) ?? sentences.at(-1);
  return compact(hit?.text ?? text).slice(0, 600);
}

/** A few sentences either side of `offset`, about `target` characters long. */
function sentenceWindow(text: string, offset: number, target = 600): string {
  const sentences = sentencesWithOffsets(text);
  if (sentences.length === 0) return compact(text).slice(0, target);
  let index = sentences.findIndex((item) => offset >= item.start && offset < item.end);
  if (index < 0) index = sentences.length - 1;
  let from = index;
  let to = index;
  let length = sentences[index].text.length;
  while (length < target && (from > 0 || to < sentences.length - 1)) {
    if (to < sentences.length - 1) {
      to += 1;
      length += sentences[to].text.length + 1;
    }
    if (length < target && from > 0) {
      from -= 1;
      length += sentences[from].text.length + 1;
    }
  }
  return compact(sentences.slice(from, to + 1).map((item) => item.text).join(" "));
}

export interface PlacedLine {
  text: string;
  top: number;
  fontSize: number;
}

/**
 * The paragraph around a tapped word. With line positions from the PDF, a paragraph ends
 * where the gap between lines is clearly bigger than normal line spacing. Without them, or
 * when the page has no clear gaps, a few sentences around the word are used.
 * Line text is joined with single spaces, the same way the reader lays it out.
 */
export function paragraphAround(text: string, offset: number, lines?: readonly PlacedLine[] | null): string {
  if (lines && lines.length > 1) {
    const starts: number[] = [];
    let cursor = 0;
    for (const line of lines) {
      starts.push(cursor);
      cursor += line.text.length + 1;
    }
    let lineIndex = starts.findIndex((start, index) => offset >= start && offset < start + lines[index].text.length + 1);
    if (lineIndex < 0) lineIndex = lines.length - 1;
    const gaps = lines.slice(1).map((line, index) => line.top - lines[index].top).filter((gap) => gap > 0);
    // Normal line spacing: the lower quarter of the gaps (paragraph gaps are the bigger ones).
    const usual = gaps.length > 0 ? [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length / 4)] : 0;
    const breakAfter = (index: number) => {
      const gap = lines[index + 1].top - lines[index].top;
      const size = Math.max(lines[index].fontSize, lines[index + 1].fontSize, 1);
      return gap < 0 || gap > Math.max(usual * 1.35, size * 1.5);
    };
    let from = lineIndex;
    let to = lineIndex;
    while (from > 0 && !breakAfter(from - 1)) from -= 1;
    while (to < lines.length - 1 && !breakAfter(to)) to += 1;
    const paragraph = compact(lines.slice(from, to + 1).map((line) => line.text).join(" "));
    const wholePage = from === 0 && to === lines.length - 1 && lines.length > 12;
    if (paragraph && paragraph.length <= PARAGRAPH_MAX_CHARS && !wholePage) return paragraph;
  }
  return sentenceWindow(text, offset);
}

/**
 * Keeps a long text within `maxChars` by taking the opening of every part in turn, so the
 * whole chapter or book is represented, not only its first pages.
 */
export function sampleParts(parts: readonly string[], maxChars: number): string {
  const cleaned = parts.map(compact).filter(Boolean);
  const joined = cleaned.join("\n\n");
  if (joined.length <= maxChars) return joined;
  const share = Math.max(160, Math.floor(maxChars / cleaned.length) - 2);
  const pieces: string[] = [];
  let used = 0;
  for (const part of cleaned) {
    if (used >= maxChars) break;
    const room = Math.min(share, maxChars - used);
    let piece = part.slice(0, room);
    if (piece.length < part.length) {
      const sentenceEnd = Math.max(piece.lastIndexOf(". "), piece.lastIndexOf("? "), piece.lastIndexOf("! "));
      piece = sentenceEnd > room * 0.5 ? piece.slice(0, sentenceEnd + 1) : piece.replace(/\s+\S*$/, "") + "…";
    }
    pieces.push(piece);
    used += piece.length + 2;
  }
  return pieces.join("\n\n");
}

type DocLike = Pick<LocalPdfDocumentRecord, "chapters" | "chunks" | "pageCount">;

function pageChunks(doc: DocLike, page: number): CitationReadyChunk[] {
  return doc.chunks.filter((chunk) => chunk.page_number === page);
}

export interface StudyChapter {
  title: string;
  /** False when the book has no contents list and the "chapter" is just a run of pages. */
  named: boolean;
  from: number;
  to: number;
  chunks: CitationReadyChunk[];
}

const PLACEHOLDER = /^page\s+\d+$/i;

/**
 * Chapters to study by. Uses the book's contents list; when the PDF has none (the reader then
 * lists every page as "Page N"), uses the section headings found in the text; failing that,
 * the whole document counts as one chapter.
 */
export function studyChapters(doc: DocLike): StudyChapter[] {
  const ordered = [...doc.chunks].sort((a, b) => a.page_number - b.page_number);
  const named = doc.chapters.filter((chapter) => !PLACEHOLDER.test(chapter.title.trim()));
  if (named.length > 0) {
    const sorted = [...named].sort((a, b) => a.pageNumber - b.pageNumber);
    return sorted.map((chapter, index) => {
      const next = sorted[index + 1];
      const to = next ? Math.max(chapter.pageNumber, next.pageNumber - 1) : Math.max(chapter.pageNumber, doc.pageCount);
      const chunks = ordered.filter((chunk) => chunk.page_number >= chapter.pageNumber && chunk.page_number <= to);
      return { title: chapter.title, named: true, from: chapter.pageNumber, to, chunks };
    });
  }
  const groups: StudyChapter[] = [];
  for (const chunk of ordered) {
    const heading = compact(chunk.section_heading ?? "");
    const usable = heading && !PLACEHOLDER.test(heading) ? heading : "";
    const last = groups.at(-1);
    if (last && (!usable || usable === last.title)) {
      last.chunks.push(chunk);
      last.to = chunk.page_number;
      continue;
    }
    groups.push({ title: usable, named: Boolean(usable), from: chunk.page_number, to: chunk.page_number, chunks: [chunk] });
  }
  // Too many tiny groups means the headings aren't chapters: treat the document as one.
  if (groups.length <= 1 || groups.length > Math.max(3, doc.pageCount / 2)) {
    const first = ordered[0]?.page_number ?? 1;
    const last = ordered.at(-1)?.page_number ?? first;
    return [{ title: "", named: false, from: first, to: last, chunks: ordered }];
  }
  return groups;
}

export function chapterForPage(doc: DocLike, page: number): StudyChapter | null {
  const chapters = studyChapters(doc);
  let found: StudyChapter | null = chapters[0] ?? null;
  for (const chapter of chapters) {
    if (chapter.from <= page) found = chapter;
  }
  return found;
}

function textByPage(chunks: readonly CitationReadyChunk[]): string[] {
  const byPage = new Map<number, string[]>();
  for (const chunk of chunks) byPage.set(chunk.page_number, [...(byPage.get(chunk.page_number) ?? []), chunk.text]);
  return [...byPage.values()].map((texts) => texts.join(" "));
}

export function pageScope(doc: DocLike, page: number): StudyScope | null {
  const chunks = pageChunks(doc, page);
  const text = sampleParts(chunks.map((chunk) => chunk.text), PAGE_MAX_CHARS);
  if (!text) return null;
  return { kind: "page", label: `Page ${page}`, text, pageNumber: page, pages: { from: page, to: page } };
}

export function chapterScope(doc: DocLike, page: number, maxChars = CHAPTER_MAX_CHARS): StudyScope | null {
  const chapter = chapterForPage(doc, page);
  if (!chapter) return null;
  // One part per page, so every page of the chapter is represented.
  const text = sampleParts(textByPage(chapter.chunks), maxChars);
  if (!text) return null;
  const title = compact(chapter.title).slice(0, 80);
  return {
    kind: "chapter",
    label: chapter.named ? title : chapter.from === chapter.to ? `Page ${chapter.from}` : `Pages ${chapter.from}–${chapter.to}`,
    text,
    pageNumber: chapter.from,
    pages: { from: chapter.from, to: chapter.to },
  };
}

export function bookScope(doc: DocLike, title: string, maxChars = BOOK_MAX_CHARS): StudyScope | null {
  const chapters = studyChapters(doc);
  const parts =
    chapters.length > 1
      ? chapters.map((chapter) => {
          const body = chapter.chunks.map((chunk) => chunk.text).join(" ");
          return chapter.named ? `${chapter.title}: ${body}` : body;
        })
      : textByPage(chapters[0]?.chunks ?? []);
  const text = sampleParts(parts, maxChars);
  if (!text) return null;
  const first = chapters[0]?.from ?? 1;
  const last = Math.max(first, chapters.at(-1)?.to ?? first, doc.pageCount);
  return {
    kind: "book",
    label: compact(title).slice(0, 80) || "This book",
    text,
    pageNumber: first,
    pages: { from: first, to: last },
  };
}

/** Small words whose dictionary entry doesn't help a student ("the", "it", "of"…). */
const COMMON_WORDS = new Set(
  (
    "a an the and or but nor so yet for of in on at to from by with as is are was were be been being am " +
    "it its it's this that these those he she they we you i me him her them us my your our their his hers " +
    "do does did done has have had not no yes if then than there here what which who whom whose when where why how " +
    "all any each some such can could will would shall should may might must also very just only into onto upon " +
    "about over under up down out off again more most less other one two three"
  ).split(" ")
);

export function isCommonWord(word: string): boolean {
  return COMMON_WORDS.has(word.trim().toLowerCase());
}
