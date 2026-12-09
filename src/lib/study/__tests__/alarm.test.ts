import { afterEach, describe, expect, it, vi } from "vitest";
import { ALARM_VIBRATION, keepScreenAwake, ringOnce, showAlarmNotification } from "../alarm";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function fakeAudio() {
  const started: number[] = [];
  const node = () => ({
    connect: vi.fn(),
    frequency: { value: 0 },
    type: "sine",
    gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
    start: (at: number) => started.push(at),
    stop: vi.fn(),
  });
  return {
    started,
    context: { currentTime: 0, resume: vi.fn(async () => undefined), destination: {}, createOscillator: node, createGain: node } as unknown as AudioContext,
  };
}

describe("focus timer alarm", () => {
  it("rings six notes and vibrates the phone", () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: vibrate });
    const audio = fakeAudio();
    ringOnce(audio.context);
    expect(audio.started).toHaveLength(6);
    expect(vibrate).toHaveBeenCalledWith(ALARM_VIBRATION);
  });

  it("still vibrates when sound isn't available", () => {
    const vibrate = vi.fn(() => true);
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: vibrate });
    ringOnce(null);
    expect(vibrate).toHaveBeenCalled();
  });

  it("shows the notification through the service worker (the form Android supports)", async () => {
    vi.stubGlobal("Notification", Object.assign(vi.fn(), { permission: "granted" }));
    const showNotification = vi.fn(async () => undefined);
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { getRegistration: vi.fn(async () => ({ showNotification })) },
    });
    expect(await showAlarmNotification("Break is over", "Resume studying.")).toBe(true);
    expect(showNotification).toHaveBeenCalledWith(
      "Break is over",
      expect.objectContaining({ body: "Resume studying.", requireInteraction: true, tag: "oryzen-focus-timer" })
    );
  });

  it("does nothing when notifications aren't allowed", async () => {
    vi.stubGlobal("Notification", Object.assign(vi.fn(), { permission: "denied" }));
    expect(await showAlarmNotification("Break is over", "Resume studying.")).toBe(false);
  });

  it("asks the phone to keep the screen on", async () => {
    const lock = { release: vi.fn(async () => undefined) };
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: vi.fn(async () => lock) } });
    expect(await keepScreenAwake()).toBe(lock);
  });
});
