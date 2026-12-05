import { readPrivateString, writePrivateString } from "@/lib/privacy/account-vault";
import { addDays } from "@/lib/streak/study-days";

/**
 * XP, levels, daily quests and streak freezes (owner, 5 Dec 2026, after VaidyaGenie).
 * Plain rules on the student's own device, no AI and no server.
 */
export const XP_KEY = "oryzen_xp_v1";
export const DAILY_GOAL_XP = 50;
export const MAX_FREEZES = 2;

export type XpAction = "lesson" | "checkpoint" | "perfect" | "card" | "quest";

export const XP_FOR: Record<XpAction, number> = {
  lesson: 20,
  checkpoint: 50,
  perfect: 10,
  card: 2,
  quest: 10,
};

export interface XpDay {
  xp: number;
  lessons: number;
  cards: number;
  checkpoints: number;
  /** Quest ids finished today (each pays once). */
  quests: string[];
}

export interface XpState {
  total: number;
  days: Record<string, XpDay>;
  freezes: number;
  /** Days a freeze covered, so the streak carried on. */
  frozenDays: string[];
  /** Lessons and checkpoints already paid, so XP is never given twice. */
  paid: string[];
}

export const EMPTY_XP: XpState = { total: 0, days: {}, freezes: 0, frozenDays: [], paid: [] };
const KEEP_DAYS = 120;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

const emptyDay = (): XpDay => ({ xp: 0, lessons: 0, cards: 0, checkpoints: 0, quests: [] });

export function parseXp(raw: string | null): XpState {
  try {
    const value = JSON.parse(raw ?? "null") as Partial<XpState> | null;
    if (!value || typeof value !== "object") return { ...EMPTY_XP };
    const days: Record<string, XpDay> = {};
    for (const [day, entry] of Object.entries(value.days ?? {})) {
      if (!DAY_RE.test(day) || !entry || typeof entry !== "object") continue;
      const e = entry as Partial<XpDay>;
      days[day] = {
        xp: Math.max(0, Number(e.xp) || 0),
        lessons: Math.max(0, Number(e.lessons) || 0),
        cards: Math.max(0, Number(e.cards) || 0),
        checkpoints: Math.max(0, Number(e.checkpoints) || 0),
        quests: Array.isArray(e.quests) ? e.quests.filter((q): q is string => typeof q === "string") : [],
      };
    }
    return {
      total: Math.max(0, Number(value.total) || 0),
      days,
      freezes: Math.min(MAX_FREEZES, Math.max(0, Number(value.freezes) || 0)),
      frozenDays: Array.isArray(value.frozenDays) ? value.frozenDays.filter((d): d is string => typeof d === "string" && DAY_RE.test(d)) : [],
      paid: Array.isArray(value.paid) ? value.paid.filter((p): p is string => typeof p === "string").slice(-5000) : [],
    };
  } catch {
    return { ...EMPTY_XP };
  }
}

export function readXp(userId: string | null): XpState {
  if (typeof window === "undefined") return { ...EMPTY_XP };
  return parseXp(readPrivateString(XP_KEY, userId));
}

export function writeXp(userId: string | null, state: XpState): void {
  if (!userId || typeof window === "undefined") return;
  writePrivateString(XP_KEY, JSON.stringify(state), userId);
  window.dispatchEvent(new CustomEvent("oryzen-xp-change"));
}

function prune(state: XpState, today: string): XpState {
  const oldest = addDays(today, -KEEP_DAYS);
  const days: Record<string, XpDay> = {};
  for (const [day, entry] of Object.entries(state.days)) if (day >= oldest) days[day] = entry;
  return { ...state, days, frozenDays: state.frozenDays.filter((day) => day >= oldest) };
}

/**
 * Adds XP for an action. `once` is a key (for a lesson or checkpoint) so the same thing never
 * pays twice. Returns the state unchanged when already paid.
 */
export function awardXp(state: XpState, today: string, action: XpAction, once?: string, count = 1): XpState {
  if (once && state.paid.includes(once)) return state;
  const day = { ...(state.days[today] ?? emptyDay()) };
  const xp = XP_FOR[action] * count;
  day.xp += xp;
  if (action === "lesson") day.lessons += count;
  if (action === "card") day.cards += count;
  if (action === "checkpoint") day.checkpoints += count;
  return prune(
    {
      ...state,
      total: state.total + xp,
      days: { ...state.days, [today]: day },
      paid: once ? [...state.paid, once].slice(-5000) : state.paid,
    },
    today
  );
}

export function recordXp(userId: string | null, today: string, action: XpAction, once?: string, count = 1): XpState {
  const before = readXp(userId);
  let next = awardXp(before, today, action, once, count);
  if (next !== before) next = settleQuests(next, today, null);
  if (next !== before) writeXp(userId, next);
  return next;
}

/* ---------------- Levels ---------------- */

export const LEVELS = [
  { name: "Seed", from: 0 },
  { name: "Sprout", from: 100 },
  { name: "Sapling", from: 300 },
  { name: "Young tree", from: 700 },
  { name: "Tree", from: 1500 },
  { name: "Grove", from: 3000 },
  { name: "Forest", from: 6000 },
] as const;

export function levelFor(total: number): { level: number; name: string; from: number; next: number | null; progress: number } {
  let index = 0;
  LEVELS.forEach((level, i) => {
    if (total >= level.from) index = i;
  });
  const from = LEVELS[index].from;
  const next = LEVELS[index + 1]?.from ?? null;
  const progress = next === null ? 1 : (total - from) / (next - from);
  return { level: index + 1, name: LEVELS[index].name, from, next, progress: Math.max(0, Math.min(1, progress)) };
}

/* ---------------- Daily quests ---------------- */

export type QuestId = "lesson1" | "cards5" | "cards10" | "minutes10" | "minutes20" | "checkpoint1" | "goal";

export interface Quest {
  id: QuestId;
  title: string;
  target: number;
  measure: "lessons" | "cards" | "minutes" | "checkpoints" | "xp";
}

const QUESTS: Record<QuestId, Quest> = {
  lesson1: { id: "lesson1", title: "Finish 1 lesson on your book path", target: 1, measure: "lessons" },
  cards5: { id: "cards5", title: "Revise 5 cards", target: 5, measure: "cards" },
  cards10: { id: "cards10", title: "Revise 10 cards", target: 10, measure: "cards" },
  minutes10: { id: "minutes10", title: "Study for 10 minutes", target: 10, measure: "minutes" },
  minutes20: { id: "minutes20", title: "Study for 20 minutes", target: 20, measure: "minutes" },
  checkpoint1: { id: "checkpoint1", title: "Pass a chapter checkpoint", target: 1, measure: "checkpoints" },
  goal: { id: "goal", title: `Reach today's goal of ${DAILY_GOAL_XP} XP`, target: DAILY_GOAL_XP, measure: "xp" },
};

function seedOf(day: string): number {
  let hash = 0;
  for (const ch of day) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return hash;
}

/** Three quests a day, the same all day: one study-time quest, one revision quest, one more. */
export function questsFor(day: string): Quest[] {
  const seed = seedOf(day);
  const time = seed % 3 === 0 ? QUESTS.minutes20 : QUESTS.minutes10;
  const cards = seed % 2 === 0 ? QUESTS.cards10 : QUESTS.cards5;
  const third = [QUESTS.lesson1, QUESTS.goal, QUESTS.checkpoint1, QUESTS.lesson1][seed % 4];
  return [time, cards, third];
}

export function questProgress(quest: Quest, day: XpDay | undefined, minutes: number): number {
  const d = day ?? emptyDay();
  const value =
    quest.measure === "minutes" ? minutes : quest.measure === "xp" ? d.xp : quest.measure === "lessons" ? d.lessons : quest.measure === "cards" ? d.cards : d.checkpoints;
  return Math.min(quest.target, value);
}

/**
 * Pays quests that are now done (10 XP each), and gives a streak freeze when all three are
 * done for the day (hold up to 2). `minutes` is today's study minutes, if known.
 */
export function settleQuests(state: XpState, today: string, minutes: number | null): XpState {
  let next = state;
  const quests = questsFor(today);
  for (const quest of quests) {
    const day = next.days[today];
    if (day?.quests.includes(quest.id)) continue;
    if (quest.measure === "minutes" && minutes === null) continue;
    if (questProgress(quest, day, minutes ?? 0) < quest.target) continue;
    const paidDay = { ...(next.days[today] ?? emptyDay()) };
    paidDay.quests = [...paidDay.quests, quest.id];
    paidDay.xp += XP_FOR.quest;
    next = { ...next, total: next.total + XP_FOR.quest, days: { ...next.days, [today]: paidDay } };
    if (paidDay.quests.length === quests.length) {
      next = { ...next, freezes: Math.min(MAX_FREEZES, next.freezes + 1) };
    }
  }
  return next;
}

/* ---------------- Streak freeze ---------------- */

/**
 * If yesterday had no stamp but the day before did (so the streak would break today), uses a
 * freeze to cover yesterday. Covers at most one missed day, like a real freeze.
 */
export function applyStreakFreeze(state: XpState, today: string, stamped: (day: string) => boolean): XpState {
  const yesterday = addDays(today, -1);
  const before = addDays(today, -2);
  if (state.freezes <= 0) return state;
  if (stamped(yesterday) || state.frozenDays.includes(yesterday)) return state;
  if (!stamped(before) && !state.frozenDays.includes(before)) return state;
  return { ...state, freezes: state.freezes - 1, frozenDays: [...state.frozenDays, yesterday] };
}
