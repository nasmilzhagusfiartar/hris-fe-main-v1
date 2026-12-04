const SHORT_MONTHS = [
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
];

/**
 * Format a "YYYY-MM" string into "Jan 2020".
 * Returns empty string if empty, or original value if not matching YYYY-MM.
 */
export function formatMonthYear(value) {
  const raw = String(value || "").trim();
  if (!raw) return "";
  const m = raw.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (!m) return raw;
  const monthIdx = Number(m[2]) - 1;
  return `${SHORT_MONTHS[monthIdx]} ${m[1]}`;
}

/**
 * Format a work experience period into "Jan 2020 – Jun 2023" or "Jan 2020 – Present".
 */
export function formatWorkPeriod(startMonthYear, endMonthYear) {
  const start = formatMonthYear(startMonthYear) || "-";
  const end = formatMonthYear(endMonthYear) || "Present";
  return `${start} – ${end}`;
}

/**
 * Return current year-month in "YYYY-MM" format.
 */
export function getCurrentYearMonth() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}
