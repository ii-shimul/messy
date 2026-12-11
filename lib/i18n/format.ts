import type { MemberStatus, UserRole } from "@/db/schema";
import { formatPaisa } from "@/lib/money";
import type { Locale } from "./types";

const BENGALI_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"] as const;

const EN_SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const BN_SHORT_MONTHS = [
  "জানু",
  "ফেব্রু",
  "মার্চ",
  "এপ্রি",
  "মে",
  "জুন",
  "জুলাই",
  "আগ",
  "সেপ্টে",
  "অক্টো",
  "নভে",
  "ডিসে",
] as const;

const EN_LONG_MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const BN_LONG_MONTHS = [
  "জানুয়ারি",
  "ফেব্রুয়ারি",
  "মার্চ",
  "এপ্রিল",
  "মে",
  "জুন",
  "জুলাই",
  "আগস্ট",
  "সেপ্টেম্বর",
  "অক্টোবর",
  "নভেম্বর",
  "ডিসেম্বর",
] as const;

export function toLocaleDigits(
  value: string | number,
  locale: Locale
): string {
  const str = String(value);
  if (locale === "en") return str;
  return str.replace(/\d/g, (d) => BENGALI_DIGITS[Number(d)] ?? d);
}

export function formatMoney(
  paisa: number,
  locale: Locale,
  opts?: { signed?: boolean; includeCurrency?: boolean }
): string {
  const base = formatPaisa(paisa, opts);
  if (locale === "en") return base;
  const includeCurrency = opts?.includeCurrency ?? true;
  const swapped = includeCurrency ? base.replace(/ BDT$/, " ৳") : base;
  return toLocaleDigits(swapped, "bn");
}

export function formatDateShortLocale(dateStr: string, locale: Locale): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (monthIdx < 0 || monthIdx > 11 || Number.isNaN(day)) return dateStr;

  if (locale === "bn") {
    return `${toLocaleDigits(day, "bn")} ${BN_SHORT_MONTHS[monthIdx]}`;
  }
  return `${EN_SHORT_MONTHS[monthIdx]} ${String(day).padStart(2, "0")}`;
}

export function formatMonthLabelLocale(monthStr: string, locale: Locale): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthStr);
  if (!match) return monthStr;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return monthStr;

  if (locale === "bn") {
    return `${BN_LONG_MONTHS[monthIdx]} ${toLocaleDigits(year, "bn")}`;
  }
  return `${EN_LONG_MONTHS[monthIdx]} ${year}`;
}

const dhakaTimePartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Dhaka",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

const dhakaDateTimePartsFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Dhaka",
  month: "numeric",
  day: "2-digit",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

export function formatDhakaTimeLocale(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  if (locale === "en") {
    return dhakaTimePartsFormatter.format(date);
  }

  const parts = dhakaTimePartsFormatter.formatToParts(date);
  const hour = parts.find((p) => p.type === "hour")?.value ?? "";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "";
  const dayPeriod = parts.find((p) => p.type === "dayPeriod")?.value ?? "";
  const bnPeriod =
    dayPeriod === "AM" ? "পূর্বাহ্ণ" : dayPeriod === "PM" ? "অপরাহ্ণ" : dayPeriod;

  return `${toLocaleDigits(hour, "bn")}:${toLocaleDigits(minute, "bn")} ${bnPeriod}`.trim();
}

export function formatDhakaDateTimeLocale(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  if (locale === "en") {
    return date.toLocaleString("en-US", {
      timeZone: "Asia/Dhaka",
      month: "short",
      day: "2-digit",
      hour: "numeric",
      minute: "2-digit",
    });
  }

  const parts = dhakaDateTimePartsFormatter.formatToParts(date);
  const monthNum = Number(parts.find((p) => p.type === "month")?.value ?? "1");
  const dayNum = Number(parts.find((p) => p.type === "day")?.value ?? "1");
  const hour = parts.find((p) => p.type === "hour")?.value ?? "";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "";
  const dayPeriod = parts.find((p) => p.type === "dayPeriod")?.value ?? "";
  const bnMonth = BN_SHORT_MONTHS[monthNum - 1] ?? "";
  const bnPeriod =
    dayPeriod === "AM" ? "পূর্বাহ্ণ" : dayPeriod === "PM" ? "অপরাহ্ণ" : dayPeriod;

  return `${toLocaleDigits(dayNum, "bn")} ${bnMonth}, ${toLocaleDigits(hour, "bn")}:${toLocaleDigits(minute, "bn")} ${bnPeriod}`.trim();
}

export function formatRole(role: UserRole, locale: Locale): string {
  if (locale === "bn") {
    return role === "manager" ? "ম্যানেজার" : "সদস্য";
  }
  return role === "manager" ? "manager" : "member";
}

export function formatMemberStatus(status: MemberStatus, locale: Locale): string {
  if (locale === "bn") {
    if (status === "active") return "সক্রিয়";
    if (status === "pending") return "অপেক্ষমাণ";
    return "নিষ্ক্রিয়";
  }
  return status;
}

export function formatMonthStatus(
  status: "open" | "closed",
  locale: Locale
): string {
  if (locale === "bn") {
    return status === "closed" ? "বন্ধ" : "চলমান";
  }
  return status.toUpperCase();
}

export function formatBazarStatus(
  status: "pending" | "done" | "swapped",
  locale: Locale
): string {
  if (locale === "bn") {
    if (status === "done") return "সম্পন্ন";
    if (status === "swapped") return "বদল";
    return "বাকি";
  }
  return status.toUpperCase();
}

export function formatAuditAction(
  action: "CREATE" | "UPDATE" | "DELETE",
  locale: Locale
): string {
  if (locale === "bn") {
    if (action === "CREATE") return "যোগ";
    if (action === "UPDATE") return "হালনাগাদ";
    return "মুছে ফেলা";
  }
  return action;
}
