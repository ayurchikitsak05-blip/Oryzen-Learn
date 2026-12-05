/**
 * Shared notes for the same book (owner, 5 Dec 2026). A student can share an answer or note
 * with everyone who has the identical book file; others read it free, without a new AI call.
 */
export type SharedNoteKind = "explain" | "illustrative" | "story" | "high_yield_revision" | "note";

export const SHARED_NOTE_KINDS: readonly SharedNoteKind[] = ["explain", "illustrative", "story", "high_yield_revision", "note"];

export const SHARED_KIND_LABEL: Record<SharedNoteKind, string> = {
  explain: "Simple explanation",
  illustrative: "Illustrated",
  story: "Story",
  high_yield_revision: "Notes",
  note: "Student notes",
};

export interface SharedBookNote {
  id: string;
  bookTitle: string;
  scopeLabel: string;
  pageFrom: number;
  pageTo: number;
  kind: SharedNoteKind;
  title: string;
  body: string;
  authorName: string;
  helpful: number;
  views: number;
  createdAt: string;
  /** True when the signed-in student shared it (so they can remove it). */
  mine: boolean;
}

export const FILE_HASH_RE = /^[a-f0-9]{64}$/;
export const MAX_SHARES_PER_DAY = 30;

export function isSharedKind(value: unknown): value is SharedNoteKind {
  return typeof value === "string" && (SHARED_NOTE_KINDS as readonly string[]).includes(value);
}

/** A nickname is optional; names that look like phone numbers or emails are replaced. */
export function cleanAuthorName(value: unknown): string {
  const name = typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, 40) : "";
  if (!name || /@|\d{5,}/.test(name)) return "A student";
  return name;
}

/** Notes that cover the given pages (for "already made by students" in the study sheet). */
export function notesCovering(notes: readonly SharedBookNote[], from: number, to: number, kind?: SharedNoteKind): SharedBookNote[] {
  return notes.filter(
    (note) => note.pageFrom === from && note.pageTo === to && (!kind || note.kind === kind)
  );
}
