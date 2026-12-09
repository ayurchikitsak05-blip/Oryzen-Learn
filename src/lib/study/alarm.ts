/**
 * Focus timer alarm (owner, 9 Dec 2026): when a study block or a break ends, a student who
 * has stepped away must notice. The old reminder was one quiet 0.2-second beep, and its
 * notification used a form Android Chrome doesn't support. Now:
 * - a clear ringing pattern with vibration, repeated until the student answers it;
 * - a phone notification through the app's service worker (the form Android supports);
 * - the screen stays awake during a session, so the timer keeps running to the minute.
 */

/** How often the alarm rings again until it's answered, and for how long. */
export const ALARM_REPEAT_MS = 15_000;
export const ALARM_MAX_RINGS = 8;
export const ALARM_VIBRATION = [500, 200, 500, 200, 900];

const RING_NOTES = [880, 1175, 1568];

/** Plays one ring: three rising notes, twice. About 1.6 seconds. */
export function ringOnce(context: AudioContext | null): void {
  try {
    if (context) {
      void context.resume();
      const start = context.currentTime + 0.02;
      for (let round = 0; round < 2; round += 1) {
        RING_NOTES.forEach((frequency, index) => {
          const at = start + round * 0.85 + index * 0.24;
          const oscillator = context.createOscillator();
          const gain = context.createGain();
          oscillator.type = "triangle";
          oscillator.frequency.value = frequency;
          gain.gain.setValueAtTime(0.0001, at);
          gain.gain.exponentialRampToValueAtTime(0.35, at + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
          oscillator.connect(gain);
          gain.connect(context.destination);
          oscillator.start(at);
          oscillator.stop(at + 0.24);
        });
      }
    }
  } catch {
    // The on-screen alert and vibration still carry the reminder.
  }
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") navigator.vibrate(ALARM_VIBRATION);
  } catch {
    // Not every phone allows vibration.
  }
}

/**
 * A phone notification. Android Chrome only shows notifications through the service worker;
 * other browsers also accept the plain form.
 */
export async function showAlarmNotification(title: string, body: string): Promise<boolean> {
  if (typeof window === "undefined" || typeof Notification === "undefined") return false;
  if (Notification.permission !== "granted") return false;
  const options: NotificationOptions & { vibrate?: number[]; renotify?: boolean } = {
    body,
    tag: "oryzen-focus-timer",
    renotify: true,
    requireInteraction: true,
    vibrate: ALARM_VIBRATION,
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    data: { url: "/focus" },
  };
  try {
    const registration = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration() : undefined;
    if (registration) {
      await registration.showNotification(title, options);
      return true;
    }
  } catch {
    // Fall back to the plain form below.
  }
  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}

type WakeLockLike = { release: () => Promise<void>; released?: boolean };

/** Keeps the screen on while a session runs, so the timer and alarm stay on time. */
export async function keepScreenAwake(): Promise<WakeLockLike | null> {
  try {
    const wakeLock = (navigator as Navigator & { wakeLock?: { request: (type: "screen") => Promise<WakeLockLike> } }).wakeLock;
    if (!wakeLock || document.visibilityState !== "visible") return null;
    return await wakeLock.request("screen");
  } catch {
    return null;
  }
}
