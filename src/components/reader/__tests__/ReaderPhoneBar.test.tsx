import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ReaderPhoneBar } from "../ReaderPhoneBar";

afterEach(cleanup);

function setup(overrides: Partial<React.ComponentProps<typeof ReaderPhoneBar>> = {}) {
  const props: React.ComponentProps<typeof ReaderPhoneBar> = {
    ready: true,
    hidden: false,
    title: "Biology Class 9",
    page: 3,
    totalPages: 40,
    documents: [
      { id: "a", title: "Biology Class 9" },
      { id: "b", title: "Physics" },
    ],
    activeId: "a",
    bookmarked: false,
    fitMode: "width",
    sharedCount: 2,
    canAddOwnNotes: true,
    onPrev: vi.fn(),
    onNext: vi.fn(),
    onOpenFile: vi.fn(),
    onSwitch: vi.fn(),
    onContents: vi.fn(),
    onPages: vi.fn(),
    onNotes: vi.fn(),
    onBookmark: vi.fn(),
    onTransform: vi.fn(),
    onAsk: vi.fn(),
    onFit: vi.fn(),
    onZoom: vi.fn(),
    onResetZoom: vi.fn(),
    onFullscreen: vi.fn(),
    onStudy: vi.fn(),
    onSharedNotes: vi.fn(),
    onAddOwnNotes: vi.fn(),
    ...overrides,
  };
  render(<ReaderPhoneBar {...props} />);
  return props;
}

describe("phone reader bar", () => {
  it("shows the page and turns pages", () => {
    const props = setup();
    expect(screen.getByTestId("reader-phone-page").textContent).toContain("3/40");
    fireEvent.click(screen.getByLabelText("Next page"));
    fireEvent.click(screen.getByLabelText("Previous page"));
    expect(props.onNext).toHaveBeenCalledTimes(1);
    expect(props.onPrev).toHaveBeenCalledTimes(1);
  });

  it("opens Study and studies a chapter, then closes the sheet", () => {
    const props = setup();
    fireEvent.click(screen.getByTestId("reader-phone-study"));
    fireEvent.click(screen.getByTestId("reader-phone-study-chapter"));
    expect(props.onStudy).toHaveBeenCalledWith("chapter");
    expect(screen.queryByTestId("reader-phone-study-sheet")).toBeNull();
  });

  it("keeps book tools in the More sheet", () => {
    const props = setup();
    fireEvent.click(screen.getByTestId("reader-phone-more"));
    expect(screen.getByTestId("reader-phone-more-sheet")).toBeTruthy();
    fireEvent.click(screen.getByTestId("reader-phone-contents"));
    expect(props.onContents).toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("reader-phone-more"));
    expect(screen.getByTestId("reader-phone-shared").textContent).toContain("Shared notes (2)");
    fireEvent.click(screen.getByText("Physics"));
    expect(props.onSwitch).toHaveBeenCalledWith("b");
  });

  it("shows Add on the bar itself, which opens the file picker", () => {
    const props = setup();
    fireEvent.click(screen.getByTestId("reader-phone-add-book"));
    expect(props.onOpenFile).toHaveBeenCalledTimes(1);
  });

  it("opens the file picker when no book is open yet", () => {
    const props = setup({ ready: false, title: "Open a PDF" });
    fireEvent.click(screen.getByTestId("reader-phone-title"));
    expect(props.onOpenFile).toHaveBeenCalled();
  });
});
