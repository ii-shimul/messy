const BDT_INPUT_RE = /^\d+(?:\.(\d{1,2}))?$/;
const MAX_PAISA = 100_000_000;

const bdtFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Parses a positive decimal BDT string (up to 2 decimals) into integer paisa.
 * Returns null for invalid, negative, or oversized amounts.
 */
export function parseBdtToPaisa(input: string): number | null {
  const cleaned = input.trim().replace(/,/g, "");
  const match = BDT_INPUT_RE.exec(cleaned);
  if (!match) {
    return null;
  }

  const [wholePart, fracPart = ""] = cleaned.split(".");
  const whole = Number.parseInt(wholePart, 10);
  const frac = Number.parseInt(fracPart.padEnd(2, "0"), 10);

  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(frac)) {
    return null;
  }

  const totalPaisa = whole * 100 + frac;
  if (!Number.isSafeInteger(totalPaisa) || totalPaisa > MAX_PAISA) {
    return null;
  }

  return totalPaisa;
}

/**
 * Formats integer paisa as 2-decimal BDT (e.g., `1,250.50 BDT` or `+340.50 BDT`).
 */
export function formatPaisa(
  paisa: number,
  opts?: { signed?: boolean; includeCurrency?: boolean }
): string {
  const signed = opts?.signed ?? false;
  const includeCurrency = opts?.includeCurrency ?? true;
  const safePaisa = Number.isFinite(paisa) ? Math.round(paisa) : 0;
  const absBdt = bdtFormatter.format(Math.abs(safePaisa) / 100);

  let prefix = "";
  if (safePaisa < 0) {
    prefix = "-";
  } else if (signed && safePaisa > 0) {
    prefix = "+";
  }

  return includeCurrency ? `${prefix}${absBdt} BDT` : `${prefix}${absBdt}`;
}

/**
 * Splits a bill total equally across selected members, assigning any 1-paisa
 * remainder deterministically by ascending userId order so shares sum exactly.
 */
export function splitBillEqually(
  totalPaisa: number,
  userIds: string[]
): Array<{ userId: string; shareAmount: number }> {
  const uniqueIds = Array.from(new Set(userIds)).sort((a, b) =>
    a.localeCompare(b)
  );
  if (uniqueIds.length === 0) {
    return [];
  }

  const safeTotal = Math.max(0, Math.round(totalPaisa));
  const baseShare = Math.floor(safeTotal / uniqueIds.length);
  const remainder = safeTotal % uniqueIds.length;

  return uniqueIds.map((userId, index) => ({
    userId,
    shareAmount: baseShare + (index < remainder ? 1 : 0),
  }));
}
