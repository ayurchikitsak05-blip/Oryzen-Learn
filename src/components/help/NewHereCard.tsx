"use client";

import React, { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { HelpCircle, X } from "lucide-react";

const KEY = "oryzen_new_here_dismissed_v1";

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

const noSubscribe = () => () => undefined;

/** "New to Oryzen? See what it can do" on Today, until the student hides it (8 Dec 2026). */
export function NewHereCard() {
  const saved = useSyncExternalStore(noSubscribe, readDismissed, () => true);
  const [closed, setClosed] = useState(false);
  if (saved || closed) return null;
  const hide = () => {
    try {
      window.localStorage.setItem(KEY, "1");
    } catch {
      // Private mode: it just shows again next time.
    }
    setClosed(true);
  };
  return (
    <section className="card-soft relative flex items-center gap-3 p-4" data-testid="new-here">
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-beige-2 text-accent">
        <HelpCircle className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1 pr-6">
        <p className="font-semibold text-heading">New to Oryzen Learn?</p>
        <p className="text-sm text-muted">See everything it can do, in simple questions and answers.</p>
        <Link href="/about" className="mt-1 inline-flex text-sm font-semibold text-accent underline-offset-4 hover:underline" data-testid="new-here-open">
          What is Oryzen Learn? →
        </Link>
      </div>
      <button type="button" onClick={hide} aria-label="Hide" className="absolute right-2 top-2 rounded-full p-1.5 text-muted hover:bg-beige-2" data-testid="new-here-hide">
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </section>
  );
}
