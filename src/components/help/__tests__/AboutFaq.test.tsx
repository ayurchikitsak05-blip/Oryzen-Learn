import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AboutFaq } from "../AboutFaq";

afterEach(cleanup);

describe("What is Oryzen Learn? page", () => {
  it("lists the questions and filters them by search", () => {
    render(<AboutFaq />);
    expect(screen.getAllByTestId("about-question").length).toBeGreaterThan(20);
    fireEvent.change(screen.getByTestId("about-search"), { target: { value: "anki" } });
    expect(screen.getByText("I use Anki. Can I bring my decks?")).toBeTruthy();
    fireEvent.change(screen.getByTestId("about-search"), { target: { value: "qqqq" } });
    expect(screen.getByTestId("about-no-results")).toBeTruthy();
  });
});
