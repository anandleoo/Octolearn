import { addDays, dateKey } from './dates';

export const XP_PER_LEVEL = 100;

export function levelFromXp(xp: number): { level: number; intoLevel: number; ratio: number } {
  const level = Math.floor(xp / XP_PER_LEVEL) + 1;
  const intoLevel = xp % XP_PER_LEVEL;
  return { level, intoLevel, ratio: intoLevel / XP_PER_LEVEL };
}

/**
 * Streak = number of consecutive days with activity, counting back from today.
 * If the user hasn't done anything yet today, yesterday's streak is still alive
 * (they still have until midnight to continue it).
 */
export function streakFromActivity(activity: Record<string, number>, today: Date): number {
  let cursor = today;
  if (!(dateKey(cursor) in activity)) cursor = addDays(cursor, -1);
  let streak = 0;
  while (dateKey(cursor) in activity) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** XP earned on each of the last 7 days, oldest first, ending today. */
export function lastSevenDays(
  activity: Record<string, number>,
  today: Date,
): { key: string; date: Date; xp: number }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(today, i - 6);
    const key = dateKey(date);
    return { key, date, xp: activity[key] ?? 0 };
  });
}

/**
 * Longest run of consecutive study days ever recorded. Character unlocks use this instead of the current streak,
 * so missing a day never takes back a character that was already earned.
 */
export function longestStreak(activity: Record<string, number>): number {
  const days = new Set(Object.keys(activity));
  let longest = 0;
  for (const key of days) {
    const [year, month, day] = key.split('-').map(Number);
    if (!year || !month || !day) continue;
    const date = new Date(year, month - 1, day);
    // Count only from the first day of each run, so every run is walked once.
    if (days.has(dateKey(addDays(date, -1)))) continue;
    let length = 0;
    let cursor = date;
    while (days.has(dateKey(cursor))) {
      length += 1;
      cursor = addDays(cursor, 1);
    }
    longest = Math.max(longest, length);
  }
  return longest;
}
