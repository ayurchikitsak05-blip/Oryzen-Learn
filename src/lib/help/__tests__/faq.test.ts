import { describe, expect, it } from "vitest";
import { FAQ, searchFaq } from "../faq";
import { decideAccessRedirect } from "@/lib/access/gate";

describe("What is Oryzen Learn? questions", () => {
  it("covers every main feature with a unique question", () => {
    const ids = FAQ.flatMap((group) => group.items.map((item) => item.id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ["what", "cost", "upload", "word", "explain", "summary", "bookpath", "revise", "anki", "youtube", "xp", "shared", "points", "handwritten", "beta", "mistake"]) {
      expect(ids).toContain(id);
    }
    expect(FAQ.flatMap((group) => group.items).every((item) => item.a.join(" ").length > 60)).toBe(true);
  });

  it("states the real price and allowances", () => {
    const cost = FAQ[0].items.find((item) => item.id === "cost")!.a.join(" ");
    expect(cost).toContain("₹149");
    expect(cost).toContain("5 a day");
    expect(cost).toContain("40 AI helps");
  });

  it("finds questions by any word in the question or answer", () => {
    const found = searchFaq(FAQ, "hindi").flatMap((group) => group.items.map((item) => item.id));
    expect(found).toContain("upload");
    expect(searchFaq(FAQ, "zzzz")).toEqual([]);
    expect(searchFaq(FAQ, "")).toHaveLength(FAQ.length);
  });

  it("is open to everyone, signed in or not", () => {
    expect(decideAccessRedirect({ pathname: "/about", isAuthenticated: false, accessStatus: null, role: null })).toBeNull();
    expect(decideAccessRedirect({ pathname: "/about", isAuthenticated: true, accessStatus: "free_pending", role: "student" })).toBeNull();
  });
});
