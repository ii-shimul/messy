const BD_CANONICAL_PHONE_RE = /^8801[3-9]\d{8}$/;

/**
 * Normalize Bangladesh mobile numbers (`017...`, `+88017...`, `88017...`)
 * into canonical `8801XXXXXXXXX` format, or return `null` if invalid.
 */
export function normalizeBdPhone(raw: string): string | null {
  const digits = raw.replace(/[\s\-()+]/g, "");

  let canonical = digits;
  if (digits.startsWith("01") && digits.length === 11) {
    canonical = `88${digits}`;
  } else if (digits.startsWith("1") && digits.length === 10) {
    canonical = `880${digits}`;
  }

  return BD_CANONICAL_PHONE_RE.test(canonical) ? canonical : null;
}

/** Format canonical `8801XXXXXXXXX` as local `01XXXXXXXXX` for UI display. */
export function formatBdPhoneLocal(canonical: string): string {
  return canonical.startsWith("880") ? canonical.slice(2) : canonical;
}

/** Build a `wa.me` share URL containing the mess name and single-use invite link. */
export function buildWhatsAppInviteUrl(
  canonicalPhone: string,
  memberName: string,
  messName: string,
  inviteUrl: string
): string {
  const message = `Hi ${memberName}, join "${messName}" on messy (expires in 48h): ${inviteUrl}`;
  return `https://wa.me/${canonicalPhone}?text=${encodeURIComponent(message)}`;
}
