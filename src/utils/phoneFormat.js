/**
 * Strip any Indonesian phone format (+628xx, 628xx, 08xx, 8xx, with dashes/spaces)
 * down to the local mobile digits starting with 8 (e.g. "81234567890").
 */
export function stripToLocalIndonesianDigits(raw) {
  if (raw === null || raw === undefined) return "";
  const str = String(raw).trim();
  if (!str) return "";

  let digits = str.replace(/[^0-9]/g, "");
  if (digits.startsWith("620")) {
    digits = digits.slice(3);
  } else if (digits.startsWith("62")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = digits.slice(1);
  }

  return digits.slice(0, 12);
}

/**
 * Convert raw input into E.164 Indonesian mobile format (+628xxxxxxxxx).
 */
export function toIndonesianE164(raw) {
  const local = stripToLocalIndonesianDigits(raw);
  if (!local) return "";
  return `+62${local}`;
}

/**
 * Format an Indonesian phone number for read-only display: +62 812-3456-7890.
 * Non-matching legacy values are returned safely as-is.
 */
export function formatIndonesianPhone(raw) {
  if (raw === null || raw === undefined) return "-";
  const str = String(raw).trim();
  if (!str || str === "-") return "-";

  const cleaned = str.replace(/[\s\-\.\(\)]+/g, "");
  let local = null;

  if (/^\+620?8\d{7,11}$/.test(cleaned)) {
    local = cleaned.replace(/^\+620?/, "");
  } else if (/^620?8\d{7,11}$/.test(cleaned)) {
    local = cleaned.replace(/^620?/, "");
  } else if (/^08\d{7,11}$/.test(cleaned)) {
    local = cleaned.slice(1);
  } else if (/^8\d{7,11}$/.test(cleaned)) {
    local = cleaned;
  }

  if (!local) {
    return str;
  }

  const p1 = local.slice(0, 3);
  const p2 = local.slice(3, 7);
  const p3 = local.slice(7);

  if (p3) {
    return `+62 ${p1}-${p2}-${p3}`;
  }
  if (p2) {
    return `+62 ${p1}-${p2}`;
  }
  return `+62 ${p1}`;
}

/**
 * Returns true if empty or a valid Indonesian mobile number normalizable to +628\d{7,11}.
 * Returns false for legacy/invalid non-empty phone numbers so UI can flag them.
 */
export function isValidIndonesianPhone(raw) {
  if (raw === null || raw === undefined) return true;
  const str = String(raw).trim();
  if (!str || str === "-") return true;

  const cleaned = str.replace(/[\s\-\.\(\)]+/g, "");
  return (
    /^\+620?8\d{7,11}$/.test(cleaned) ||
    /^620?8\d{7,11}$/.test(cleaned) ||
    /^08\d{7,11}$/.test(cleaned) ||
    /^8\d{7,11}$/.test(cleaned)
  );
}
