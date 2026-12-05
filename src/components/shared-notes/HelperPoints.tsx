"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Gift } from "lucide-react";
import { ui } from "@/components/ui/classes";
import {
  OWN_NOTES_PER_DAY,
  POINTS_FOR_OWN_NOTES,
  POINTS_PER_HELPFUL,
  POINT_REASON_LABEL,
  REDEEM_OPTIONS,
} from "@/lib/shared-notes/points";

type Points = { balance: number; recent: Array<{ delta: number; reason: string; createdAt: string }> };

/**
 * Helper points (owner, 5 Dec 2026): earned by sharing your own notes and when students find
 * them helpful; spent on free Pro days. Hidden until the server has points switched on.
 */
export function HelperPoints() {
  const [points, setPoints] = useState<Points | null>(null);
  const [confirm, setConfirm] = useState<(typeof REDEEM_OPTIONS)[number] | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    void fetch("/api/helper-points", { credentials: "same-origin" })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: Points | null) => setPoints(data))
      .catch(() => setPoints(null));
  }, []);
  useEffect(load, [load]);

  if (!points) return null;

  const redeem = async () => {
    if (!confirm) return;
    setBusy(true);
    const response = await fetch("/api/helper-points", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ days: confirm.days }),
    }).catch(() => null);
    const data = (await response?.json().catch(() => ({}))) as { proUntil?: string; error?: string } | undefined;
    setBusy(false);
    setConfirm(null);
    if (response?.ok && data?.proUntil) {
      const until = new Date(data.proUntil).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
      setMessage({ ok: true, text: `Done! You have Pro until ${until}.` });
      load();
    } else {
      setMessage({ ok: false, text: data?.error ?? "That didn't go through. Try again." });
    }
  };

  return (
    <section className="card-soft space-y-3 p-4" data-testid="helper-points" aria-labelledby="helper-points-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="helper-points-title" className="flex items-center gap-2 font-semibold text-heading">
          <Gift className="h-4 w-4 text-accent" aria-hidden="true" /> Helper points
        </h2>
        <span className="font-display text-2xl text-heading" data-testid="helper-points-balance">
          {points.balance}
        </span>
      </div>
      <p className="text-xs text-muted">
        Share your own notes for a book: +{POINTS_FOR_OWN_NOTES} points (up to {OWN_NOTES_PER_DAY} a day). Each student who finds them helpful: +{POINTS_PER_HELPFUL}. Open a book and tap “Add my notes”.
      </p>
      <div className="grid grid-cols-2 gap-2">
        {REDEEM_OPTIONS.map((option) => (
          <button
            key={option.days}
            type="button"
            disabled={points.balance < option.points}
            onClick={() => {
              setMessage(null);
              setConfirm(option);
            }}
            className="flex min-h-14 flex-col items-start justify-center rounded-2xl border border-line px-3 text-left hover:bg-beige-2 disabled:opacity-50"
            data-testid={`helper-points-redeem-${option.days}`}
          >
            <span className="text-sm font-semibold text-heading">{option.label}</span>
            <span className="text-xs text-muted">{option.points} points</span>
          </button>
        ))}
      </div>
      {confirm ? (
        <div className="space-y-2 rounded-2xl bg-beige-2 p-3 text-sm text-ink" data-testid="helper-points-confirm">
          <p>
            Spend <span className="font-semibold">{confirm.points} points</span> on <span className="font-semibold">{confirm.label}</span>? The days are added to your Pro (after any Pro you already have).
          </p>
          <p className="text-xs text-muted">If you pay monthly by auto-renew, you&apos;ll still be charged as usual; turn off auto-renew in My plan to use free days instead.</p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => void redeem()} className={`${ui.primary} min-h-10`} data-testid="helper-points-confirm-yes">
              {busy ? "Adding…" : "Yes, use my points"}
            </button>
            <button type="button" onClick={() => setConfirm(null)} className={`${ui.ghost} min-h-10`}>
              Not now
            </button>
          </div>
        </div>
      ) : null}
      {message ? (
        <p className={message.ok ? ui.success : ui.alert} role="status" data-testid="helper-points-message">
          {message.text}
        </p>
      ) : null}
      {points.recent.length > 0 ? (
        <details className="text-sm">
          <summary className="cursor-pointer text-xs font-semibold text-muted">Recent points</summary>
          <ul className="mt-2 space-y-1">
            {points.recent.map((row, index) => (
              <li key={`${row.createdAt}-${index}`} className="flex justify-between gap-2 text-xs">
                <span className="text-ink">{POINT_REASON_LABEL[row.reason] ?? row.reason}</span>
                <span className={row.delta > 0 ? "font-semibold text-success" : "text-muted"}>
                  {row.delta > 0 ? `+${row.delta}` : row.delta}
                </span>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
