import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let search = "";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(search),
}));

import { AgeCheck } from "../ConsentScreens";

const assign = vi.fn();

function reply(body: unknown, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } }));
}

beforeEach(() => {
  search = "";
  assign.mockReset();
  Object.defineProperty(window, "location", { configurable: true, value: { ...window.location, assign } });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function fill() {
  fireEvent.change(screen.getByLabelText(/month/i), { target: { value: "01" } });
  fireEvent.change(screen.getByLabelText(/year/i), { target: { value: "2006" } });
}

describe("age check moves on after Continue", () => {
  it("opens the page the student was going to, with a full page load", async () => {
    search = "next=%2Freader";
    const fetchMock = vi.fn((url: string, init?: RequestInit) =>
      init?.method === "POST" ? reply({ ok: true, minor: false, consented: false }) : reply({ status: { needsBirthMonth: true, minor: false, consented: false } })
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<AgeCheck />);
    fill();
    fireEvent.click(screen.getByTestId("age-continue"));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/reader"));
  });

  it("sends an under-18 student to the parent step", async () => {
    vi.stubGlobal("fetch", vi.fn((url: string, init?: RequestInit) =>
      init?.method === "POST" ? reply({ ok: true, minor: true, consented: false }) : reply({ status: { needsBirthMonth: true, minor: false, consented: false } })
    ));
    render(<AgeCheck />);
    fill();
    fireEvent.click(screen.getByTestId("age-continue"));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/parent-consent"));
  });

  it("never loops back to the age page itself", async () => {
    search = "next=%2Fage-check";
    vi.stubGlobal("fetch", vi.fn((url: string, init?: RequestInit) =>
      init?.method === "POST" ? reply({ ok: true, minor: false, consented: false }) : reply({ status: { needsBirthMonth: true, minor: false, consented: false } })
    ));
    render(<AgeCheck />);
    fill();
    fireEvent.click(screen.getByTestId("age-continue"));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/hub"));
  });

  it("moves on by itself when the date of birth is already saved", async () => {
    vi.stubGlobal("fetch", vi.fn(() => reply({ status: { needsBirthMonth: false, minor: false, consented: false } })));
    render(<AgeCheck />);
    await waitFor(() => expect(assign).toHaveBeenCalledWith("/hub"));
  });

  it("shows the error and lets the student try again", async () => {
    vi.stubGlobal("fetch", vi.fn((url: string, init?: RequestInit) =>
      init?.method === "POST" ? reply({ error: "Please check the month and year of birth." }, 400) : reply({ status: { needsBirthMonth: true, minor: false, consented: false } })
    ));
    render(<AgeCheck />);
    fill();
    fireEvent.click(screen.getByTestId("age-continue"));
    expect(await screen.findByRole("alert")).toHaveProperty("textContent", "Please check the month and year of birth.");
    expect(screen.getByTestId("age-continue").textContent).toBe("Continue");
    expect(assign).not.toHaveBeenCalled();
  });
});
