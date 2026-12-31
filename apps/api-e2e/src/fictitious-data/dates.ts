type DateOnly = { day: number; month: number; year: number };

/** each date keeps its place around the day the script runs: a deadline to come stays to come */
export function dayFromToday(days: number): DateOnly {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return { day: date.getUTCDate(), month: date.getUTCMonth() + 1, year: date.getUTCFullYear() };
}

export function isoDayFromToday(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
