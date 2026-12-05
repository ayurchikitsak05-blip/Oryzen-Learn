/**
 * Helper points (owner, 5 Dec 2026). The rules live in the database
 * (20261205000002_helper_points.sql); these numbers are for showing them to students.
 */
export const POINTS_FOR_OWN_NOTES = 20;
export const POINTS_PER_HELPFUL = 5;
export const OWN_NOTES_PER_DAY = 5;

export const REDEEM_OPTIONS = [
  { days: 7, points: 70, label: "7 days of Pro" },
  { days: 30, points: 300, label: "1 month of Pro" },
] as const;

export const POINT_REASON_LABEL: Record<string, string> = {
  note_shared: "Shared your own notes",
  note_helpful: "A student found your notes helpful",
  reversed: "Notes hidden after reports",
  redeemed: "Spent on Pro days",
};
