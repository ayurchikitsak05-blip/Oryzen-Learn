import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TransformDialog from "../TransformDialog";
import type { LocalPdfDocumentRecord } from "@/lib/reader/storage";

vi.mock("@/components/ai/AiHelpsLeft", () => ({ notifyAiHelpUsed: vi.fn() }));
const vault = new Map<string, string>();
vi.mock("@/lib/privacy/account-vault", () => ({
  readPrivateString: (key: string) => vault.get(key) ?? null,
  writePrivateString: (key: string, value: string) => void vault.set(key, value),
}));

function chunk(page: number, text: string, heading = "Cells") {
  return { id: `c${page}-${text.length}`, page_number: page, section_heading: heading, text } as never;
}

const book = {
  id: "doc-1",
  title: "Big Practice Book",
  fileName: "big.pdf",
  fileHash: "hash-1",
  pageCount: 6,
  chapters: [
    { title: "Chapter 1: Cells", pageNumber: 1 },
    { title: "Chapter 2: Tissues", pageNumber: 4 },
  ],
  chunks: [
    chunk(1, "Cells are the basic unit of life. Robert Hooke first saw cells in cork."),
    chunk(2, "The plasma membrane controls what enters and leaves the cell."),
    chunk(3, "Mitochondria release energy from food for the cell to use."),
    chunk(4, "Tissues are groups of similar cells that do one job together.", "Tissues"),
    chunk(5, "Epithelial tissue covers the body and lines its organs.", "Tissues"),
    chunk(6, "Muscle tissue contracts to move the body.", "Tissues"),
  ],
} as unknown as LocalPdfDocumentRecord;

const sent: Array<Record<string, unknown>> = [];

beforeEach(() => {
  sent.length = 0;
  vault.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}")) as Record<string, unknown>;
      sent.push(body);
      return new Response(
        JSON.stringify({
          payload: {
            revision: {
              quickSummary: `Summary of ${String(body.sectionHeading)}`,
              keyPoints: ["Point A"],
              examPractice: ["Question A?"],
              revisionTable: [{ topic: "Cell", remember: "Basic unit of life" }],
              memoryAid: "Cells build tissues",
            },
            key_points: [],
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    })
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("revision sheet from a page, a chapter or the whole book", () => {
  it("offers all three, starting with the page being read", () => {
    render(<TransformDialog open pdfDocument={book} activePage={2} onClose={vi.fn()} />);
    expect(screen.getByTestId("transform-scope-page").getAttribute("aria-checked")).toBe("true");
    expect(screen.getByTestId("transform-scope-chapter")).toBeTruthy();
    expect(screen.getByTestId("transform-scope-book")).toBeTruthy();
    expect(screen.getByTestId("transform-scope-label").textContent).toContain("Page 2");
  });

  it("makes the sheet from only the page being read", async () => {
    render(<TransformDialog open pdfDocument={book} activePage={2} onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId("transform-generate"));
    await waitFor(() => expect(screen.getByTestId("transform-edition").textContent).toContain("Summary of Page 2"));
    expect(String(sent[0].selectedText)).toContain("plasma membrane");
    expect(String(sent[0].selectedText)).not.toContain("Mitochondria");
  });

  it("makes the sheet from the chapter the page belongs to", async () => {
    render(<TransformDialog open pdfDocument={book} activePage={5} onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId("transform-scope-chapter"));
    fireEvent.click(screen.getByTestId("transform-generate"));
    await waitFor(() => expect(screen.getByTestId("transform-edition")).toBeTruthy());
    const text = String(sent[0].selectedText);
    expect(text).toContain("Epithelial");
    expect(text).not.toContain("plasma membrane");
  });

  it("makes the sheet from the whole book", async () => {
    render(<TransformDialog open pdfDocument={book} activePage={1} onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId("transform-scope-book"));
    expect(screen.getByTestId("transform-scope-label").textContent).toContain("All 6 pages");
    fireEvent.click(screen.getByTestId("transform-generate"));
    await waitFor(() => expect(screen.getByTestId("transform-edition").textContent).toContain("Whole book"));
    const text = String(sent[0].selectedText);
    expect(text).toContain("Hooke");
    expect(text).toContain("Muscle");
  });

  it("shows a saved sheet again without asking the study helper twice", async () => {
    const view = render(<TransformDialog open pdfDocument={book} activePage={3} onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId("transform-generate"));
    await waitFor(() => expect(screen.getByTestId("transform-edition")).toBeTruthy());
    view.unmount();
    render(<TransformDialog open pdfDocument={book} activePage={3} onClose={vi.fn()} />);
    expect(screen.getByTestId("transform-generate").textContent).toBe("Show revision sheet");
    fireEvent.click(screen.getByTestId("transform-generate"));
    await waitFor(() => expect(screen.getByTestId("transform-edition")).toBeTruthy());
    expect(sent).toHaveLength(1);
  });

  it("shows the table and memory aid the study helper wrote", async () => {
    render(<TransformDialog open pdfDocument={book} activePage={1} onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId("transform-generate"));
    await waitFor(() => expect(screen.getByTestId("transform-table").textContent).toContain("Basic unit of life"));
    expect(screen.getByTestId("transform-memory-aid").textContent).toContain("Cells build tissues");
  });

  it("says why when there are no AI helps left, and shows no made-up sheet", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify({ error: "You've used today's 5 AI helps.", code: "daily_allowance" }), {
          status: 429,
          headers: { "Content-Type": "application/json" },
        })
      )
    );
    render(<TransformDialog open pdfDocument={book} activePage={1} onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId("transform-scope-book"));
    fireEvent.click(screen.getByTestId("transform-generate"));
    await waitFor(() => expect(screen.getByTestId("transform-problem").textContent).toContain("5 AI helps"));
    expect(screen.queryByTestId("transform-edition")).toBeNull();
    expect(vault.size).toBe(0);
  });

  it("doesn't pass off the helper's stand-in answer as a revision sheet", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ payload: { used_fallback: true, revision: { quickSummary: "x", keyPoints: [], examPractice: [] } } }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
    );
    render(<TransformDialog open pdfDocument={book} activePage={1} onClose={vi.fn()} />);
    fireEvent.click(screen.getByTestId("transform-generate"));
    await waitFor(() => expect(screen.getByTestId("transform-problem").textContent).toContain("try again"));
    expect(screen.queryByTestId("transform-edition")).toBeNull();
  });
});
