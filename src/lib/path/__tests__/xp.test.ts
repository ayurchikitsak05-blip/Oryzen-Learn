import { describe, expect, it } from "vitest";
import { EMPTY_XP, applyStreakFreeze, awardXp, levelFor, questsFor, settleQuests } from "../xp";
import { currentStreak } from "@/lib/streak/study-days";

describe("XP, levels, quests and streak freezes", () => {
  it("pays XP once per lesson and levels up", () => {
    let state = awardXp({ ...EMPTY_XP }, "2026-12-05", "lesson", "book:l1");
    state = awardXp(state, "2026-12-05", "lesson", "book:l1");
    expect(state.total).toBe(20);
    expect(state.days["2026-12-05"].lessons).toBe(1);
    expect(levelFor(0).name).toBe("Seed");
    expect(levelFor(150)).toMatchObject({ name: "Sprout", level: 2, next: 300 });
  });

  it("gives three quests a day, the same all day", () => {
    expect(questsFor("2026-12-05")).toEqual(questsFor("2026-12-05"));
    expect(questsFor("2026-12-05")).toHaveLength(3);
  });

  it("pays finished quests and gives a streak freeze for all three (max 2)", () => {
    const day = "2026-12-05";
    let state = { ...EMPTY_XP };
    for (let i = 0; i < 12; i += 1) state = awardXp(state, day, "card");
    for (let i = 0; i < 3; i += 1) state = awardXp(state, day, "lesson", `l${i}`);
    state = awardXp(state, day, "checkpoint", "u1");
    state = settleQuests(state, day, 25);
    expect(state.days[day].quests).toHaveLength(3);
    expect(state.freezes).toBe(1);
    expect(settleQuests(state, day, 25)).toBe(state);
  });

  it("uses a freeze for one missed day, so the streak carries on", () => {
    const days = { "2026-12-02": 15, "2026-12-03": 12 };
    const stamped = (day: string) => (days[day as keyof typeof days] ?? 0) >= 10;
    const state = applyStreakFreeze({ ...EMPTY_XP, freezes: 1 }, "2026-12-05", stamped);
    expect(state.frozenDays).toEqual(["2026-12-04"]);
    expect(state.freezes).toBe(0);
    expect(currentStreak("2026-12-05", days, 10, new Set(state.frozenDays))).toBe(3);
    expect(currentStreak("2026-12-05", days)).toBe(0);
  });
});
