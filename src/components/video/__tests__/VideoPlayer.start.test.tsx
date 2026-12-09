import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PrakritiThemePalette } from "@/lib/prakriti/config";
import VideoPlayer from "../VideoPlayer";

const theme = { id: "classic" } as unknown as PrakritiThemePalette;

afterEach(cleanup);

describe("lecture player with no lecture yet", () => {
  it("waits for a link instead of playing a stand-in video", () => {
    render(<VideoPlayer youtubeUrlOrId={null} currentTimeSeconds={0} durationSeconds={0} onTimeUpdate={vi.fn()} theme={theme} />);
    expect(screen.getByTestId("video-empty-player")).toBeTruthy();
    expect(screen.queryByTestId("youtube-iframe-player")).toBeNull();
    expect((screen.getByLabelText("Lecture link") as HTMLInputElement).value).toBe("");
  });

  it("loads the pasted YouTube link", () => {
    const onChange = vi.fn();
    render(
      <VideoPlayer youtubeUrlOrId={null} currentTimeSeconds={0} durationSeconds={0} onTimeUpdate={vi.fn()} onChangeYouTubeUrl={onChange} theme={theme} />
    );
    fireEvent.change(screen.getByLabelText("Lecture link"), { target: { value: "https://youtu.be/5KfHxF6Vhps?si=abc" } });
    fireEvent.click(screen.getByText("Load"));
    expect(onChange).toHaveBeenCalledWith("https://youtu.be/5KfHxF6Vhps?si=abc", "5KfHxF6Vhps");
    expect(screen.getByTestId("youtube-iframe-player").getAttribute("src")).toContain("/embed/5KfHxF6Vhps");
  });

  it("says so when the link isn't a YouTube link", () => {
    const onChange = vi.fn();
    render(
      <VideoPlayer youtubeUrlOrId={null} currentTimeSeconds={0} durationSeconds={0} onTimeUpdate={vi.fn()} onChangeYouTubeUrl={onChange} theme={theme} />
    );
    fireEvent.change(screen.getByLabelText("Lecture link"), { target: { value: "https://example.com/lecture" } });
    fireEvent.click(screen.getByText("Load"));
    expect(screen.getByTestId("video-link-error").textContent).toContain("doesn't look like a YouTube link");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("reports the real length of the video", () => {
    const onDurationKnown = vi.fn();
    render(
      <VideoPlayer
        youtubeUrlOrId="https://www.youtube.com/watch?v=5KfHxF6Vhps"
        currentTimeSeconds={0}
        durationSeconds={3600}
        onTimeUpdate={vi.fn()}
        onDurationKnown={onDurationKnown}
        theme={theme}
      />
    );
    act(() => {
      window.dispatchEvent(
        new MessageEvent("message", {
          origin: "https://www.youtube.com",
          data: JSON.stringify({ event: "infoDelivery", info: { duration: 1344.2, currentTime: 0 } }),
        })
      );
    });
    expect(onDurationKnown).toHaveBeenCalledWith(1344);
  });
});
