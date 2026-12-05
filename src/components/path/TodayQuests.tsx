"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Snowflake, Target } from "lucide-react";
import { useSignedInScope } from "@/components/coach/CoachHost";
import { usePrivateReady } from "@/lib/privacy/use-private-ready";
import { todayKey } from "@/lib/sprint/plan";
import {
  DAILY_GOAL_XP,
  EMPTY_XP,
  MAX_FREEZES,
  levelFor,
  questProgress,
  questsFor,
  readXp,
  type XpState,
} from "@/lib/path/xp";

/** The student's XP, read from their device and refreshed when it changes. */
export function useXp(): { xp: XpState; ready: boolean } {
  const userId = useSignedInScope();
  const ready = usePrivateReady(userId);
  const [xp, setXp] = useState<XpState>(EMPTY_XP);
  useEffect(() => {
    if (!ready) return;
    const load = () => setXp(readXp(userId));
    load();
    window.addEventListener("oryzen-xp-change", load);
    return () => window.removeEventListener("oryzen-xp-change", load);
  }, [ready, userId]);
  return { xp, ready };
}

/** "Lv 2 · Sprout · 140 XP" (5 Dec 2026, after VaidyaGenie's levels). */
export function XpBadge() {
  const { xp, ready } = useXp();
  if (!ready) return null;
  const level = levelFor(xp.total);
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-xs font-semibold text-heading" data-testid="xp-badge">
      Lv {level.level} · {level.name}
      <span className="text-muted">· {xp.total} XP</span>
    </span>
  );
}

/** Today's goal, three daily quests and streak freezes. All from the student's own activity. */
export function TodayQuests({ todayMinutes, testId = "today-quests" }: { todayMinutes: number; testId?: string }) {
  const { xp, ready } = useXp();
  if (!ready) return null;
  const day = todayKey();
  const today = xp.days[day];
  const quests = questsFor(day);
  const goal = Math.min(DAILY_GOAL_XP, today?.xp ?? 0);
  const level = levelFor(xp.total);
  return (
    <section className="card-soft space-y-3 p-4" data-testid={testId} aria-labelledby={`${testId}-title`}>
      <div className="flex items-center justify-between gap-2">
        <h2 id={`${testId}-title`} className="flex items-center gap-2 font-semibold text-heading">
          <Target className="h-4 w-4 text-accent" aria-hidden="true" /> Today&apos;s quests
        </h2>
        <span className="text-xs text-muted">
          Lv {level.level} · {level.name}
        </span>
      </div>
      <div>
        <div className="flex justify-between text-xs text-muted">
          <span>Daily goal</span>
          <span data-testid="today-goal">
            {goal} / {DAILY_GOAL_XP} XP
          </span>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-beige-2" aria-hidden="true">
          <div className="grow-bar h-full bg-accent" style={{ width: `${Math.round((goal / DAILY_GOAL_XP) * 100)}%` }} />
        </div>
      </div>
      <ul className="space-y-2">
        {quests.map((quest) => {
          const value = questProgress(quest, today, todayMinutes);
          const done = (today?.quests ?? []).includes(quest.id) || value >= quest.target;
          return (
            <li key={quest.id} className="flex items-center gap-2 text-sm" data-testid="today-quest" data-done={done}>
              <span
                className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                  done ? "border-success bg-success text-canvas" : "border-line"
                }`}
              >
                {done ? <Check className="h-3 w-3" aria-hidden="true" /> : null}
              </span>
              <span className={`flex-1 ${done ? "text-muted line-through" : "text-ink"}`}>{quest.title}</span>
              <span className="text-xs text-muted">
                {value}/{quest.target}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="flex items-center gap-1.5 text-xs text-muted" data-testid="today-freezes">
        <Snowflake className="h-3.5 w-3.5" aria-hidden="true" />
        Streak freezes: {xp.freezes}/{MAX_FREEZES}. Finish all three quests to earn one; it saves your streak if you miss a day.
      </p>
      <Link href="/path" className="inline-flex text-sm font-semibold text-accent underline-offset-4 hover:underline">
        Open my book path →
      </Link>
    </section>
  );
}
