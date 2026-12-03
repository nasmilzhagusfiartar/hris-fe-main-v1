import fs from "node:fs";
import path from "node:path";

const REPORTS_DIR = path.resolve(process.cwd(), "e2e/reports");
fs.mkdirSync(REPORTS_DIR, { recursive: true });

const SMOKE_JSON = path.join(REPORTS_DIR, "smoke-results.json");
const BUSINESS_JSON = path.join(REPORTS_DIR, "business-results.json");
const SUMMARY_MD = path.join(REPORTS_DIR, "summary.md");

export function saveSmokeResults(rows) {
  fs.writeFileSync(SMOKE_JSON, JSON.stringify(rows, null, 2), "utf-8");
  buildSummaryMarkdown();
}

export function saveBusinessResults(rows) {
  fs.writeFileSync(BUSINESS_JSON, JSON.stringify(rows, null, 2), "utf-8");
  buildSummaryMarkdown();
}

export function buildSummaryMarkdown() {
  const smokeRows = fs.existsSync(SMOKE_JSON)
    ? JSON.parse(fs.readFileSync(SMOKE_JSON, "utf-8"))
    : [];
  const businessRows = fs.existsSync(BUSINESS_JSON)
    ? JSON.parse(fs.readFileSync(BUSINESS_JSON, "utf-8"))
    : [];

  const failures = [];
  const lines = [];
  lines.push("# Ringkasan Pengujian E2E Otomatis (HIP HRIS)");
  lines.push("");
  lines.push(`- **Waktu Generate**: ${new Date().toISOString()}`);
  lines.push(`- **Total Halaman Crawler**: ${smokeRows.length}`);
  lines.push(`- **Total Skenario Alur Bisnis**: ${businessRows.length}`);
  lines.push("");

  lines.push("## 1. Matriks Smoke Test Semua Role (Crawler)");
  lines.push("");
  lines.push(
    "| Role | Halaman | Buka halaman | Tombol diuji | Error console | Request gagal | 375px | 1100px | 1440px | Status |"
  );
  lines.push("|---|---|---|---:|---:|---:|---:|---:|---:|---|");
  for (const r of smokeRows) {
    const ok = r.status === "PASS";
    if (!ok) {
      failures.push({
        scope: `Smoke (${r.role} - ${r.page})`,
        message: r.errorMessage || "Failed check",
        screenshot: r.screenshot || "-",
      });
    }
    lines.push(
      `| ${r.role} | \`${r.page}\` | ${r.loaded ? "OK" : "Gagal"} | ${r.buttonsTested} | ${r.consoleErrors} | ${r.failedRequests} | ${r.w375}px | ${r.w1100}px | ${r.w1440}px | ${ok ? "✅" : "❌"} |`
    );
  }
  lines.push("");

  lines.push("## 2. Tabel Alur Bisnis");
  lines.push("");
  lines.push("| No | Skenario | Hasil yang Diharapkan | Hasil Aktual | Status |");
  lines.push("|---:|---|---|---|---|");
  for (const b of businessRows) {
    const ok = b.status === "PASS";
    if (!ok) {
      failures.push({
        scope: `Alur Bisnis #${b.no} (${b.scenario})`,
        message: b.actual || "Gagal",
        screenshot: b.screenshot || "-",
      });
    }
    lines.push(
      `| ${b.no} | ${b.scenario} | ${b.expected} | ${b.actual} | ${ok ? "✅ Lulus" : "❌ Gagal"} |`
    );
  }
  lines.push("");

  lines.push("## 3. Daftar Kegagalan");
  lines.push("");
  if (failures.length === 0) {
    lines.push("Tidak ada kegagalan. Semua skenario dan halaman lulus ✅.");
  } else {
    for (const f of failures) {
      lines.push(`- **${f.scope}**: ${f.message} (Screenshot: \`${f.screenshot}\`)`);
    }
  }
  lines.push("");

  fs.writeFileSync(SUMMARY_MD, lines.join("\n"), "utf-8");
}
