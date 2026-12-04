/**
 * Parse a salary input or API decimal value into a clean non-negative integer (IDR, no decimals).
 * Examples:
 *  - "6000000.00"   -> 6000000 (NOT 600000000!)
 *  - "6,000,000.00" -> 6000000
 *  - "6,000,000"    -> 6000000
 *  - "6.000.000"    -> 6000000
 *  - 6000000        -> 6000000
 */
export function parseSalaryToInt(value) {
  if (value === null || value === undefined || value === "") {
    return 0;
  }
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;
  }

  let str = String(value).trim().replace(/^Rp\.?\s*/i, "");
  if (!str) return 0;

  // Case 1: API decimal format with dot decimal: "6000000.00" or "6,000,000.50"
  if (/^\d{1,3}(,\d{3})*(\.\d{1,2})$/.test(str) || /^\d+\.\d{1,2}$/.test(str)) {
    const num = Number(str.replace(/,/g, ""));
    return Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
  }

  // Case 2: Indonesian decimal format with comma decimal: "6.000.000,00" or "6000000,00"
  if (/^\d{1,3}(\.\d{3})*(,\d{1,2})$/.test(str) || /^\d+,\d{1,2}$/.test(str)) {
    const num = Number(str.replace(/\./g, "").replace(",", "."));
    return Number.isFinite(num) && num >= 0 ? Math.round(num) : 0;
  }

  // Case 3: Integer with thousands separators ("6,000,000" or "6.000.000") or plain digits
  const digits = str.replace(/[^0-9]/g, "");
  if (!digits) return 0;
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

/**
 * Format an integer salary for display in form inputs as "6,000,000" (no decimals).
 */
export function formatSalaryDisplay(value) {
  if (value === null || value === undefined || value === "") {
    return "";
  }
  const intVal = parseSalaryToInt(value);
  if (intVal === 0 && String(value).trim() !== "0") {
    return "";
  }
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 0,
  }).format(intVal);
}
