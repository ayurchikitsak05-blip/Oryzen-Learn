import type { CitationReadyChunk } from "@/lib/reader/extractor";
import type { LocalPdfDocumentRecord } from "@/lib/reader/storage";
import { readPrivateString, writePrivateString } from "@/lib/privacy/account-vault";
import { sentencesWithOffsets, studyChapters } from "@/lib/reader/study-scope";

/**
 * Book Path (owner, 5 Dec 2026, after VaidyaGenie's study path). Every uploaded book becomes
 * a guided path: units (chapters) made of short lessons (a few pages each), ending in a
 * checkpoint quiz built from the book's own sentences. Pass with 80% to open the next unit,
 * or take the skip-ahead test (85%) if you already know it. No AI.
 */
export const PATH_KEY = "oryzen_book_path_v1";
export const PASS_PERCENT = 80;
export const SKIP_PERCENT = 85;
const PAGES_PER_LESSON = 3;
const PAGES_PER_PART = 12;

export interface PathLesson {
  key: string;
  title: string;
  from: number;
  to: number;
  done: boolean;
}

export interface PathUnit {
  key: string;
  index: number;
  title: string;
  from: number;
  to: number;
  lessons: PathLesson[];
  /** Checkpoint passed (or skipped with the skip-ahead test). */
  passed: boolean;
  /** Open when it's the first unit or the previous one is passed. */
  open: boolean;
  /** Every lesson done, so the checkpoint can be taken. */
  readyForCheckpoint: boolean;
}

export interface BookPathProgress {
  /** Furthest page reached per book. */
  reached: Record<string, number>;
  /** Lessons the student marked done by hand. */
  doneLessons: string[];
  /** Units whose checkpoint (or skip test) was passed, with the score. */
  passedUnits: Record<string, number>;
}

export const EMPTY_PATH: BookPathProgress = { reached: {}, doneLessons: [], passedUnits: {} };

export function parsePath(raw: string | null): BookPathProgress {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<BookPathProgress> | null;
    if (!value || typeof value !== "object") return { ...EMPTY_PATH, reached: {}, passedUnits: {} };
    const reached: Record<string, number> = {};
    for (const [id, page] of Object.entries(value.reached ?? {})) if (Number(page) > 0) reached[id] = Math.floor(Number(page));
    const passedUnits: Record<string, number> = {};
    for (const [key, score] of Object.entries(value.passedUnits ?? {})) if (Number.isFinite(Number(score))) passedUnits[key] = Number(score);
    return {
      reached,
      doneLessons: Array.isArray(value.doneLessons) ? value.doneLessons.filter((k): k is string => typeof k === "string").slice(-5000) : [],
      passedUnits,
    };
  } catch {
    return { reached: {}, doneLessons: [], passedUnits: {} };
  }
}

export function readPath(userId: string | null): BookPathProgress {
  if (typeof window === "undefined") return { reached: {}, doneLessons: [], passedUnits: {} };
  return parsePath(readPrivateString(PATH_KEY, userId));
}

export function writePath(userId: string | null, progress: BookPathProgress): void {
  if (!userId || typeof window === "undefined") return;
  writePrivateString(PATH_KEY, JSON.stringify(progress), userId);
}

type DocLike = Pick<LocalPdfDocumentRecord, "id" | "chapters" | "chunks" | "pageCount">;

/** Units for a book: its chapters, with very long ones (or a book without chapters) cut into parts. */
function unitRanges(doc: DocLike): Array<{ title: string; from: number; to: number }> {
  const chapters = studyChapters(doc);
  const out: Array<{ title: string; from: number; to: number }> = [];
  for (const chapter of chapters) {
    const span = chapter.to - chapter.from + 1;
    if (chapter.named && span <= PAGES_PER_PART * 2) {
      out.push({ title: chapter.title, from: chapter.from, to: chapter.to });
      continue;
    }
    for (let from = chapter.from, part = 1; from <= chapter.to; from += PAGES_PER_PART, part += 1) {
      const to = Math.min(chapter.to, from + PAGES_PER_PART - 1);
      const base = chapter.named ? chapter.title : "Part";
      out.push({ title: chapter.named ? `${base} · part ${part}` : `${base} ${out.length + 1}`, from, to });
    }
  }
  return out;
}

export function buildBookPath(doc: DocLike, progress: BookPathProgress): PathUnit[] {
  const reached = progress.reached[doc.id] ?? 0;
  const done = new Set(progress.doneLessons);
  const units: PathUnit[] = [];
  unitRanges(doc).forEach((range, index) => {
    const unitKey = `${doc.id}:u${range.from}`;
    const lessons: PathLesson[] = [];
    for (let from = range.from; from <= range.to; from += PAGES_PER_LESSON) {
      const to = Math.min(range.to, from + PAGES_PER_LESSON - 1);
      const key = `${doc.id}:l${from}`;
      lessons.push({
        key,
        title: from === to ? `Page ${from}` : `Pages ${from}–${to}`,
        from,
        to,
        done: done.has(key) || reached >= to,
      });
    }
    const passed = unitKey in progress.passedUnits;
    const previous = units[index - 1];
    units.push({
      key: unitKey,
      index,
      title: range.title.replace(/\s+/g, " ").trim() || `Part ${index + 1}`,
      from: range.from,
      to: range.to,
      lessons,
      passed,
      open: index === 0 || Boolean(previous?.passed),
      readyForCheckpoint: lessons.every((lesson) => lesson.done),
    });
  });
  return units;
}

/** The next thing to do on the path: the first lesson not done, or a checkpoint to take. */
export function nextStep(units: readonly PathUnit[]): { unit: PathUnit; lesson: PathLesson | null } | null {
  for (const unit of units) {
    if (unit.passed) continue;
    const lesson = unit.lessons.find((item) => !item.done) ?? null;
    return { unit, lesson };
  }
  return null;
}

export function pathPercent(units: readonly PathUnit[]): number {
  const lessons = units.flatMap((unit) => unit.lessons);
  if (lessons.length === 0) return 0;
  const done = lessons.filter((lesson) => lesson.done).length + units.filter((unit) => unit.passed).length;
  return Math.round((done / (lessons.length + units.length)) * 100);
}

/* ---------------- Checkpoint questions from the book (no AI) ---------------- */

export interface CheckQuestion {
  id: string;
  /** The sentence with the answer blanked out. */
  prompt: string;
  options: string[];
  correct: number;
  /** The full sentence, shown after answering. */
  explanation: string;
  page: number;
}

const BLANK = "_____";
const STOP = new Set(
  ("the a an and or of to in on at by for with from as is are was were be been this that these those it its which who whom " +
    "when where what how there their they them than then also into such each other some any most more very can may will " +
    "through between without within because however therefore yourself itself themselves written about above below after " +
    "before during while along across against among around under over again only even just same different another many " +
    "much often always never every first second third using used make made makes take taken given give gives called known " +
    "page chapter example worked student students figure table section shown show shows following important simple " +
    "one two three four five six seven eight nine ten half once twice " +
    "does done doing have having would should could must shall check note find keep need needs like same both").split(" ")
);

/** Patterns that usually state a fact: "X is called Y", "Y is known as X", "the unit of X is Y". */
const DEFINING = /\b(is|are|was|were)\s+(called|known as|termed|defined as|named)\b|\bunit of\b|\bmeans\b|\brefers to\b/i;
const WORD = /[A-Za-zÀ-ž][A-Za-zÀ-ž'-]{3,}/g;
const NOUNISH = /(tion|sion|ment|ity|ance|ence|ism|ology|osis|itis|ase|gen|cyte|ure|ics|ness|ide|ine)$/i;

const usable = (word: string) => !STOP.has(word.toLowerCase()) && word !== word.toUpperCase();

/** How often each word appears in the unit: key terms repeat. */
export function termCounts(texts: readonly string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const text of texts) {
    for (const word of text.match(WORD) ?? []) {
      if (!usable(word)) continue;
      const key = word.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  return counts;
}

function answerFrom(sentence: string, counts: ReadonlyMap<string, number>): { answer: string; blanked: string } | null {
  const words = (sentence.match(WORD) ?? []).filter(usable);
  if (words.length === 0) return null;
  const defining = DEFINING.exec(sentence);
  let answer: string | undefined;
  if (defining) {
    let after = sentence.slice(defining.index + defining[0].length);
    // "The unit of work is the joule": the answer comes after the "is".
    if (/unit of/i.test(defining[0])) {
      const verb = /\b(is|are)\b/i.exec(after);
      if (verb) after = after.slice(verb.index + verb[0].length);
    }
    answer = (after.match(WORD) ?? []).find(usable);
  }
  if (!answer) {
    // The sentence's key term: the word that repeats most in the unit, then a noun-like word.
    const score = (word: string) => (counts.get(word.toLowerCase()) ?? 0) * 2 + (NOUNISH.test(word) ? 3 : 0) + (/^[A-Z]/.test(word) ? 1 : 0);
    const best = [...words].sort((a, b) => score(b) - score(a))[0];
    const strong = best && ((counts.get(best.toLowerCase()) ?? 0) >= 3 || NOUNISH.test(best) || /^[A-Z]/.test(best));
    if (best && strong && score(best) >= 4) answer = best;
  }
  if (!answer) return null;
  const pattern = new RegExp(`\\b${answer.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
  if (!pattern.test(sentence)) return null;
  return { answer, blanked: sentence.replace(pattern, BLANK) };
}

/** Headings, footers and page labels make poor questions. */
function looksLikeHeading(sentence: string): boolean {
  const caps = (sentence.match(/\b[A-Z]{3,}\b/g) ?? []).length;
  return caps >= 2 || /\bpage\s+\d+\s+of\s+\d+\b/i.test(sentence) || !/[a-z]{3,}/.test(sentence);
}

function seeded(seed: number) {
  let state = seed || 1;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

/**
 * Up to `count` fill-the-gap questions from the unit's own sentences, each with three wrong
 * options taken from other answers in the same unit (so they look believable).
 */
export function checkpointQuestions(chunks: readonly CitationReadyChunk[], count = 8, seed = 7): CheckQuestion[] {
  const candidates: Array<{ blanked: string; answer: string; sentence: string; page: number; defining: boolean }> = [];
  const seen = new Set<string>();
  const counts = termCounts(chunks.map((chunk) => chunk.text));
  for (const chunk of chunks) {
    for (const item of sentencesWithOffsets(chunk.text)) {
      const sentence = item.text.replace(/\s+/g, " ").trim();
      if (sentence.length < 30 || sentence.length > 260 || /\d{3,}/.test(sentence) || looksLikeHeading(sentence)) continue;
      // Half sentences (cut by a page break) make confusing questions.
      if (!/[.!?]["')\]]*$/.test(sentence)) continue;
      const made = answerFrom(sentence, counts);
      if (!made || seen.has(made.answer.toLowerCase())) continue;
      seen.add(made.answer.toLowerCase());
      candidates.push({ ...made, sentence, page: chunk.page_number, defining: DEFINING.test(sentence) });
    }
  }
  // Fact-stating sentences first, then the rest, spread across the unit.
  candidates.sort((a, b) => Number(b.defining) - Number(a.defining));
  const picked = candidates.slice(0, count);
  const pool = candidates.map((item) => item.answer);
  const random = seeded(seed);
  return picked.map((item, index) => {
    const wrong = pool.filter((answer) => answer.toLowerCase() !== item.answer.toLowerCase());
    const distractors: string[] = [];
    while (distractors.length < 3 && wrong.length > 0) {
      distractors.push(wrong.splice(Math.floor(random() * wrong.length), 1)[0]);
    }
    const options = [...distractors];
    const correct = Math.floor(random() * (options.length + 1));
    options.splice(correct, 0, item.answer);
    return { id: `q${index}`, prompt: item.blanked, options, correct, explanation: item.sentence, page: item.page };
  }).filter((question) => question.options.length >= 2);
}

export function unitChunks(doc: DocLike, unit: Pick<PathUnit, "from" | "to">): CitationReadyChunk[] {
  return doc.chunks.filter((chunk) => chunk.page_number >= unit.from && chunk.page_number <= unit.to);
}

export function scorePercent(answers: ReadonlyArray<boolean>): number {
  if (answers.length === 0) return 0;
  return Math.round((answers.filter(Boolean).length / answers.length) * 100);
}
