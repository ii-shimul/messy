const dhakaDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Dhaka",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const shortMonthFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "short",
  day: "2-digit",
});

const monthLabelFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "UTC",
  month: "long",
  year: "numeric",
});

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Current calendar date in `Asia/Dhaka` (`YYYY-MM-DD`). */
export function getDhakaToday(now: Date = new Date()): string {
  return dhakaDateFormatter.format(now);
}

/** Current calendar month in `Asia/Dhaka` (`YYYY-MM`). */
export function getDhakaMonth(now: Date = new Date()): string {
  return getDhakaToday(now).slice(0, 7);
}

export function isValidMonthString(monthStr: string): boolean {
  return MONTH_RE.test(monthStr);
}

export function isValidDateString(dateStr: string): boolean {
  if (!DATE_RE.test(dateStr)) {
    return false;
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isPastDhakaDate(
  dateStr: string,
  now: Date = new Date()
): boolean {
  return dateStr < getDhakaToday(now);
}

export function formatDhakaDateShort(dateStr: string): string {
  if (!isValidDateString(dateStr)) {
    return dateStr;
  }
  const [y, m, d] = dateStr.split("-").map(Number);
  return shortMonthFormatter.format(new Date(Date.UTC(y, m - 1, d)));
}

export type MonthInfo = {
  month: string;
  label: string;
  startDate: string;
  endDate: string;
  daysInMonth: number;
  dates: string[];
  prevMonth: string;
  nextMonth: string;
};

export function getMonthInfo(monthStr: string): MonthInfo {
  const safeMonth = isValidMonthString(monthStr) ? monthStr : getDhakaMonth();
  const [year, monthNum] = safeMonth.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();

  const dates: string[] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    dates.push(`${safeMonth}-${String(day).padStart(2, "0")}`);
  }

  const prevDate = new Date(Date.UTC(year, monthNum - 2, 1));
  const nextDate = new Date(Date.UTC(year, monthNum, 1));

  const prevMonth = `${prevDate.getUTCFullYear()}-${String(
    prevDate.getUTCMonth() + 1
  ).padStart(2, "0")}`;
  const nextMonth = `${nextDate.getUTCFullYear()}-${String(
    nextDate.getUTCMonth() + 1
  ).padStart(2, "0")}`;

  return {
    month: safeMonth,
    label: monthLabelFormatter.format(new Date(Date.UTC(year, monthNum - 1, 1))),
    startDate: dates[0],
    endDate: dates[dates.length - 1],
    daysInMonth,
    dates,
    prevMonth,
    nextMonth,
  };
}
