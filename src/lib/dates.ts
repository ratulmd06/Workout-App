const pad = (n: number) => String(n).padStart(2, "0");

/** Sorts ISO times and days. Comparing them as words of a language is many times slower. */
export const byTime = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * The time of an edit. If the version being changed is stamped later than now,
 * because another phone's clock runs ahead, the edit still has to come after it.
 */
export const editTime = (before?: string) => new Date(Math.max(Date.now(), before ? Date.parse(before) + 1 : 0)).toISOString();

/** The calendar day where the person is, as YYYY-MM-DD. */
export function localDate(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Monday of the week that holds this day. */
export function weekStart(day: string): string {
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(day, -weekday);
}
