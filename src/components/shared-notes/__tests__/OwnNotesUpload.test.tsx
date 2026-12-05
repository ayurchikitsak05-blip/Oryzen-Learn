import React from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OwnNotesUpload } from "../OwnNotesUpload";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("Add my own notes", () => {
  it("shares typed notes for the chosen part and reports the points earned", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: "n1", shared: true, points: 20 }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const onShared = vi.fn();
    render(
      <OwnNotesUpload
        fileHash={"a".repeat(64)}
        bookTitle="Physics"
        parts={[
          { label: "Work (p. 1–4)", from: 1, to: 4 },
          { label: "Energy (p. 5–9)", from: 5, to: 9 },
        ]}
        onShared={onShared}
        onCancel={() => undefined}
      />
    );
    fireEvent.change(screen.getByTestId("own-notes-part"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("tab", { name: /Type or paste/ }));
    fireEvent.change(screen.getByTestId("own-notes-text"), { target: { value: "# Energy\n- Kinetic energy is the energy of motion.\n- Potential energy is stored." } });
    fireEvent.click(screen.getByTestId("own-notes-share"));
    await waitFor(() => expect(onShared).toHaveBeenCalledWith(20));
    const body = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string);
    expect(body).toMatchObject({ action: "share", kind: "note", pageFrom: 5, pageTo: 9, scopeLabel: "Energy (p. 5–9)", title: "My notes: Energy (p. 5–9)" });
  });

  it("needs real notes before sharing", () => {
    render(<OwnNotesUpload fileHash={"a".repeat(64)} bookTitle="Physics" parts={[{ label: "Pages 1–4", from: 1, to: 4 }]} onShared={() => undefined} onCancel={() => undefined} />);
    expect((screen.getByTestId("own-notes-share") as HTMLButtonElement).disabled).toBe(true);
  });
});
