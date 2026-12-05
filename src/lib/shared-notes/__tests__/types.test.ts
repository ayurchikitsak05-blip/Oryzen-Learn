import { describe, expect, it } from "vitest";
import { cleanAuthorName, isSharedKind, notesCovering, type SharedBookNote } from "../types";

describe("shared book notes", () => {
  it("keeps nicknames private-safe", () => {
    expect(cleanAuthorName("  Riya  ")).toBe("Riya");
    expect(cleanAuthorName("riya@gmail.com")).toBe("A student");
    expect(cleanAuthorName("9876543210")).toBe("A student");
    expect(cleanAuthorName("")).toBe("A student");
  });

  it("only allows study answers and notes", () => {
    expect(isSharedKind("high_yield_revision")).toBe(true);
    expect(isSharedKind("test_me")).toBe(false);
  });

  it("finds notes for exactly the same pages", () => {
    const note = (from: number, to: number, kind: SharedBookNote["kind"]) => ({ id: `${from}-${to}-${kind}`, pageFrom: from, pageTo: to, kind }) as SharedBookNote;
    const notes = [note(1, 12, "high_yield_revision"), note(1, 12, "story"), note(13, 20, "high_yield_revision")];
    expect(notesCovering(notes, 1, 12).map((n) => n.id)).toEqual(["1-12-high_yield_revision", "1-12-story"]);
    expect(notesCovering(notes, 1, 12, "story")).toHaveLength(1);
  });
});
