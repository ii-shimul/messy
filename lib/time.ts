const dhakaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Dhaka",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Current calendar date in `Asia/Dhaka` (`YYYY-MM-DD`). */
export function getDhakaToday(now: Date = new Date()): string {
  return dhakaDateFormatter.format(now);
}

/** Current calendar month in `Asia/Dhaka` (`YYYY-MM`). */
export function getDhakaMonth(now: Date = new Date()): string {
  return getDhakaToday(now).slice(0, 7);
}
