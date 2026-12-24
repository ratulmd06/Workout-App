import { addDays } from "./dates";

export interface SharedWeek { week_start: string; me_hit: boolean; partner_hit: boolean }
export interface Streak { current: number; longest: number; freezes: number; week: SharedWeek }

export const MAX_FREEZES = 2;
/** One freeze is earned for every this many shared weeks in a row. */
export const WEEKS_PER_FREEZE = 4;

/**
 * The streak grows by one in each week when both people hit their goal.
 * A missed week uses a freeze: the streak holds but does not grow.
 * The current week never counts against you, because it isn't over.
 */
export function sharedStreak(weeks: SharedWeek[], thisWeek: string): Streak {
  const byWeek = new Map(weeks.map((w) => [w.week_start, w]));
  const starts = [...byWeek.keys()].filter((w) => w <= thisWeek).sort();
  let current = 0;
  let longest = 0;
  let freezes = 1;
  let run = 0;
  for (let w = starts[0] ?? thisWeek; w <= thisWeek; w = addDays(w, 7)) {
    const row = byWeek.get(w);
    if (row?.me_hit && row.partner_hit) {
      current += 1;
      run += 1;
      longest = Math.max(longest, current);
      if (run % WEEKS_PER_FREEZE === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
    } else if (w < thisWeek) {
      run = 0;
      if (current > 0 && freezes > 0) freezes -= 1;
      else current = 0;
    }
  }
  return {
    current, longest, freezes,
    week: byWeek.get(thisWeek) ?? { week_start: thisWeek, me_hit: false, partner_hit: false },
  };
}
