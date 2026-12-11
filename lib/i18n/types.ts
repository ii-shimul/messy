export type Locale = "en" | "bn";

export const LOCALE_COOKIE_NAME = "messy_lang";
export const LOCALE_STORAGE_KEY = "messy_lang";
export const DEFAULT_LOCALE: Locale = "en";

export function isLocale(value: unknown): value is Locale {
  return value === "en" || value === "bn";
}
