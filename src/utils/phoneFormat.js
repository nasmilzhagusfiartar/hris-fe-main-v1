/**
 * Normalize Indonesian mobile phone input into local digits format "08xxxxxxxxxx".
 * Automatically converts pasted "+628...", "+6208...", "628...", "6208...", or "8..."
 * into "08..." and strips non-digits.
 */
export function normalizeToLocalIndonesianPhone(raw) {
  if (raw === null || raw === undefined) return "";
  const str = String(raw).trim();
  if (!str) return "";

  const cleaned = str.replace(/[\s\-\.\(\)]+/g, "");
  let digits = "";

  if (cleaned.startsWith("+620")) {
    digits = `0${cleaned.slice(4)}`;
  } else if (cleaned.startsWith("+62")) {
    digits = `0${cleaned.slice(3)}`;
  } else if (cleaned.startsWith("620")) {
    digits = `0${cleaned.slice(3)}`;
  } else if (cleaned.startsWith("62") && cleaned.length >= 10) {
    digits = `0${cleaned.slice(2)}`;
  } else {
    digits = cleaned;
  }

  return digits.replace(/[^0-9]/g, "").slice(0, 13);
}

/**
 * Format an Indonesian phone number for read-only display as plain local digits "081234567890"
 * (normalizes legacy "+628xx" / "628xx" / "08xx-xxxx" on display).
 * Non-normalizable legacy values are returned safely as-is.
 */
export function formatIndonesianPhone(raw) {
  if (raw === null || raw === undefined) return "-";
  const str = String(raw).trim();
  if (!str || str === "-") return "-";

  const cleaned = str.replace(/[\s\-\.\(\)]+/g, "");
  let normalized = null;

  if (/^\+620?8\d{8,11}$/.test(cleaned)) {
    normalized = `0${cleaned.replace(/^\+620?/, "")}`;
  } else if (/^620?8\d{8,11}$/.test(cleaned)) {
    normalized = `0${cleaned.replace(/^620?/, "")}`;
  } else if (/^08\d{8,11}$/.test(cleaned)) {
    normalized = cleaned;
  } else if (/^8\d{8,11}$/.test(cleaned)) {
    normalized = `0${cleaned}`;
  }

  return normalized || str;
}

/**
 * Returns true if empty or normalizable to ^08\d{8,11}$ (10-13 digits).
 * Returns false for non-normalizable legacy/invalid phone numbers so UI can flag them.
 */
export function isValidIndonesianPhone(raw) {
  if (raw === null || raw === undefined) return true;
  const str = String(raw).trim();
  if (!str || str === "-") return true;

  const cleaned = str.replace(/[\s\-\.\(\)]+/g, "");
  return (
    /^\+620?8\d{8,11}$/.test(cleaned) ||
    /^620?8\d{8,11}$/.test(cleaned) ||
    /^08\d{8,11}$/.test(cleaned) ||
    /^8\d{8,11}$/.test(cleaned)
  );
}
