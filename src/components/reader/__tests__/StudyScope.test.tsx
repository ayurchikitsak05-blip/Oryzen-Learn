import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudyScopeBar, StudySheet, studyChoicesFor } from "../StudyScope";

afterEach(cleanup);

describe("study without selecting", () => {
  it("lets the student pick page, chapter or whole book", () => {
    const onPick = vi.fn();
    render(<StudyScopeBar onPick={onPick} />);
    fireEvent.click(screen.getByTestId("study-scope-page"));
    fireEvent.click(screen.getByTestId("study-scope-chapter"));
    fireEvent.click(screen.getByTestId("study-scope-book"));
    expect(onPick.mock.calls.map((call) => call[0])).toEqual(["page", "chapter", "book"]);
  });

  it("leads with a summary for a chapter or book, and with Explain simply for a paragraph", () => {
    expect(studyChoicesFor("book")[0]).toMatchObject({ lens: "high_yield_revision", title: "Book summary" });
    expect(studyChoicesFor("chapter")[0].title).toBe("Chapter notes");
    expect(studyChoicesFor("paragraph")[0].lens).toBe("explain");
    expect(studyChoicesFor("paragraph").map((choice) => choice.lens)).toContain("save_passage");
  });

  it("runs the chosen kind of help on the scope", () => {
    const onChoose = vi.fn();
    render(
      <StudySheet
        scope={{ kind: "chapter", label: "Work and Energy", text: "Work is force times distance.", pageNumber: 2, pages: { from: 2, to: 5 } }}
        onChoose={onChoose}
        onClose={() => undefined}
      />
    );
    expect(screen.getByText("Study · Pages 2–5")).toBeTruthy();
    fireEvent.click(screen.getByTestId("study-choice-story"));
    expect(onChoose).toHaveBeenCalledWith("story");
  });
});
