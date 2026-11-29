import { describe, expect, it } from "vitest";
import {
  BOOK_MAX_CHARS,
  CHAPTER_MAX_CHARS,
  bookScope,
  chapterScope,
  isCommonWord,
  pageScope,
  paragraphAround,
  sampleParts,
  sentenceAround,
  studyChapters,
} from "../study-scope";
import type { CitationReadyChunk } from "../extractor";

const chunk = (page: number, text: string, heading = ""): CitationReadyChunk => ({
  chunk_id: `c${page}-${text.slice(0, 5)}`,
  document_id: "doc",
  page_number: page,
  section_heading: heading,
  text,
  bounding_box: { x: 0, y: 0, width: 1, height: 1 },
  token_estimate: 10,
});

describe("study without selecting", () => {
  it("finds the sentence and paragraph around a tapped word", () => {
    const text = "Work needs a force. The SI unit of work is the joule. Energy is the ability to do work.";
    const offset = text.indexOf("joule");
    expect(sentenceAround(text, offset)).toBe("The SI unit of work is the joule.");
    const lines = [
      { text: "Heading", top: 10, fontSize: 18 },
      { text: "Work needs a force. The SI unit", top: 60, fontSize: 10 },
      { text: "of work is the joule.", top: 72, fontSize: 10 },
      { text: "Energy is the ability to do work.", top: 110, fontSize: 10 },
    ];
    const source = lines.map((line) => line.text).join(" ");
    expect(paragraphAround(source, source.indexOf("joule"), lines)).toBe("Work needs a force. The SI unit of work is the joule.");
    // Without line positions: a few sentences around the word.
    expect(paragraphAround(text, offset)).toContain("joule");
  });

  it("keeps long chapters short by taking a part of every page", () => {
    const pages = Array.from({ length: 20 }, (_, index) => `Page ${index + 1} starts here. ${"Detail sentence. ".repeat(80)}`);
    const sample = sampleParts(pages, CHAPTER_MAX_CHARS);
    expect(sample.length).toBeLessThanOrEqual(CHAPTER_MAX_CHARS + 40);
    expect(sample).toContain("Page 1 starts");
    expect(sample).toContain("Page 20 starts");
  });

  it("uses the contents list for chapters, and ignores the reader's 'Page N' placeholders", () => {
    const chunks = [chunk(1, "Intro text."), chunk(2, "Work is force times distance."), chunk(3, "More on work."), chunk(4, "Energy is stored work.")];
    const named = { chapters: [{ title: "Work", pageNumber: 2 }, { title: "Energy", pageNumber: 4 }], chunks, pageCount: 4 };
    expect(chapterScope(named, 3)).toMatchObject({ kind: "chapter", label: "Work", pages: { from: 2, to: 3 } });
    expect(chapterScope(named, 3)?.text).toContain("More on work");

    const placeholders = { chapters: [1, 2, 3, 4].map((page) => ({ title: `Page ${page}`, pageNumber: page })), chunks, pageCount: 4 };
    expect(studyChapters(placeholders)).toHaveLength(1);
    expect(chapterScope(placeholders, 3)).toMatchObject({ label: "Pages 1–4" });
  });

  it("makes a whole-book sample within the limit, covering every chapter", () => {
    const chunks = Array.from({ length: 12 }, (_, index) => chunk(index + 1, `Chapter part ${index + 1}. ${"Text. ".repeat(400)}`));
    const doc = { chapters: [1, 4, 8].map((page, index) => ({ title: `Unit ${index + 1}`, pageNumber: page })), chunks, pageCount: 12 };
    const scope = bookScope(doc, "Physics");
    expect(scope?.text.length).toBeLessThanOrEqual(BOOK_MAX_CHARS + 40);
    expect(scope?.text).toContain("Unit 1:");
    expect(scope?.text).toContain("Unit 3:");
    expect(scope).toMatchObject({ kind: "book", label: "Physics", pages: { from: 1, to: 12 } });
    expect(pageScope(doc, 99)).toBeNull();
  });

  it("knows common little words", () => {
    expect(isCommonWord("The")).toBe(true);
    expect(isCommonWord("joule")).toBe(false);
  });
});
