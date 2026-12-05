import { describe, expect, it } from "vitest";
import { buildBookPath, checkpointQuestions, nextStep, parsePath, pathPercent, scorePercent } from "../book-path";
import type { CitationReadyChunk } from "@/lib/reader/extractor";

const chunk = (page: number, text: string): CitationReadyChunk => ({
  chunk_id: `c${page}`,
  document_id: "book",
  page_number: page,
  section_heading: "",
  text,
  bounding_box: { x: 0, y: 0, width: 1, height: 1 },
  token_estimate: 10,
});

const text =
  "Work is done when a force moves an object through a distance. The SI unit of work is the joule, named after James Joule. " +
  "Energy is defined as the capacity to do work in physics. The energy of motion is called kinetic energy by scientists. " +
  "Stored energy due to position is known as potential energy in most books. Power means the rate at which work is done over time.";

const doc = {
  id: "book",
  pageCount: 7,
  chapters: [
    { title: "Work", pageNumber: 1 },
    { title: "Energy", pageNumber: 5 },
  ],
  chunks: [1, 2, 3, 4, 5, 6, 7].map((page) => chunk(page, text)),
};

describe("Book Path", () => {
  it("turns chapters into units of 3-page lessons, opening one unit at a time", () => {
    const units = buildBookPath(doc, parsePath(null));
    expect(units.map((unit) => [unit.title, unit.from, unit.to])).toEqual([
      ["Work", 1, 4],
      ["Energy", 5, 7],
    ]);
    expect(units[0].lessons.map((lesson) => lesson.title)).toEqual(["Pages 1–3", "Page 4"]);
    expect(units[0].open).toBe(true);
    expect(units[1].open).toBe(false);
    expect(nextStep(units)?.lesson?.title).toBe("Pages 1–3");
  });

  it("counts lessons as done from reading, and opens the next unit after the checkpoint", () => {
    const progress = { reached: { book: 4 }, doneLessons: [], passedUnits: {} };
    let units = buildBookPath(doc, progress);
    expect(units[0].readyForCheckpoint).toBe(true);
    expect(nextStep(units)?.lesson).toBeNull();
    units = buildBookPath(doc, { ...progress, passedUnits: { "book:u1": 88 } });
    expect(units[1].open).toBe(true);
    expect(pathPercent(units)).toBe(60);
  });

  it("builds fill-the-gap checkpoint questions from the book's own sentences", () => {
    const questions = checkpointQuestions([chunk(1, text)], 8);
    expect(questions.length).toBeGreaterThanOrEqual(4);
    for (const question of questions) {
      expect(question.prompt).toContain("_____");
      expect(question.options).toContain(question.explanation.match(new RegExp(question.options[question.correct]))?.[0]);
      expect(new Set(question.options).size).toBe(question.options.length);
    }
    const answers = questions.map((question) => question.options[question.correct].toLowerCase());
    expect(answers).toContain("joule");
    expect(answers).toContain("kinetic");
  });

  it("scores answers", () => {
    expect(scorePercent([true, true, true, false, true])).toBe(80);
    expect(scorePercent([])).toBe(0);
  });
});
