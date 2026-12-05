import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Checkpoint } from "../Checkpoint";
import type { CheckQuestion } from "@/lib/path/book-path";

afterEach(cleanup);

const q = (id: string, answer: string): CheckQuestion => ({
  id,
  prompt: `The answer is _____ here.`,
  options: [answer, "wrong"],
  correct: 0,
  explanation: `The answer is ${answer} here.`,
  page: 1,
});

describe("chapter checkpoint", () => {
  it("explains each answer, brings a missed one back at the end, and scores first tries", () => {
    const onFinish = vi.fn();
    render(<Checkpoint title="Checkpoint" questions={[q("a", "joule"), q("b", "force")]} onFinish={onFinish} onClose={() => undefined} />);
    fireEvent.click(screen.getByTestId("checkpoint-option-1")); // wrong
    expect(screen.getByTestId("checkpoint-explanation").textContent).toMatch(/Not quite/);
    fireEvent.click(screen.getByTestId("checkpoint-next"));
    fireEvent.click(screen.getByTestId("checkpoint-option-0")); // right
    fireEvent.click(screen.getByTestId("checkpoint-next"));
    expect(screen.getByText(/second try/)).toBeTruthy();
    fireEvent.click(screen.getByTestId("checkpoint-option-0"));
    fireEvent.click(screen.getByTestId("checkpoint-next"));
    expect(screen.getByTestId("checkpoint-result").dataset.passed).toBe("false");
    fireEvent.click(screen.getByTestId("checkpoint-finish"));
    expect(onFinish).toHaveBeenCalledWith({ percent: 50, passed: false, perfect: false });
  });

  it("passes at 80% and reports a perfect score", () => {
    const onFinish = vi.fn();
    render(<Checkpoint title="Checkpoint" questions={[q("a", "joule")]} onFinish={onFinish} onClose={() => undefined} />);
    fireEvent.click(screen.getByTestId("checkpoint-option-0"));
    fireEvent.click(screen.getByTestId("checkpoint-next"));
    fireEvent.click(screen.getByTestId("checkpoint-finish"));
    expect(onFinish).toHaveBeenCalledWith({ percent: 100, passed: true, perfect: true });
  });
});
