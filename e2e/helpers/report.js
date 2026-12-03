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

  // Ringkasan per Role
  const byRole = new Map();
  for (const r of smokeRows) {
    if (!byRole.has(r.role)) {
      byRole.set(r.role, {
        urls: [],
        mobileLinks: r.mobileLinks ?? 0,
        brokenImages: 0,
        clickFailures: 0,
      });
    }
    const g = byRole.get(r.role);
    g.urls.push(r.page);
    g.brokenImages += r.brokenImages || 0;
    g.clickFailures += r.clickFailures || 0;
  }

  if (byRole.size > 0) {
    lines.push("## 0. Ringkasan Cakupan Crawler per Role");
    lines.push("");
    lines.push(
      "| Role | Jumlah Halaman | Link Mobile Drawer | Gambar Rusak | Gagal Klik | Daftar URL |"
    );
    lines.push("|---|---:|---:|---:|---:|---|");
    for (const [role, info] of byRole.entries()) {
      lines.push(
        `| ${role} | ${info.urls.length} | ${info.mobileLinks} | ${info.brokenImages} | ${info.clickFailures} | ${info.urls.map((u) => `\`${u}\``).join(", ")} |`
      );
    }
    lines.push("");
  }

  lines.push("## 1. Matriks Smoke Test Semua Role (Crawler — Light & Dark)");
  lines.push("");
  lines.push(
    "| Role | Halaman | Tema | Tombol diuji | Gagal klik | Gambar rusak | Error console | Request gagal | 375px | 1100px | 1440px | Status |"
  );
  lines.push("|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|");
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
      `| ${r.role} | \`${r.page}\` | ${r.themes || "light+dark"} | ${r.buttonsTested} | ${r.clickFailures || 0} | ${r.brokenImages || 0} | ${r.consoleErrors} | ${r.failedRequests} | ${r.w375}px | ${r.w1100}px | ${r.w1440}px | ${ok ? "✅" : "❌"} |`
    );
  }
  lines.push("");

  lines.push("## 2. Tabel Alur Bisnis (Real UI)");
  lines.push("");
  lines.push(
    "| No | Skenario | Langkah UI | Durasi (s) | Flag | Hasil yang Diharapkan | Hasil Aktual | Screenshot | Status |"
  );
  lines.push("|---:|---|---:|---:|---|---|---|---|---|");
  for (const b of businessRows) {
    const ok = b.status === "PASS";
    const dur =
      typeof b.durationSec === "number" ? b.durationSec.toFixed(1) : "-";
    const flag =
      typeof b.durationSec === "number" && b.durationSec < 2.0
        ? "⚠️ <2s"
        : "OK";
    const shots = Array.isArray(b.screenshots)
      ? b.screenshots.filter(Boolean).map((s) => `\`${s}\``).join(", ")
      : b.screenshot
        ? `\`${b.screenshot}\``
        : "-";
    if (!ok) {
      failures.push({
        scope: `Alur Bisnis #${b.no} (${b.scenario})`,
        message: b.actual || "Gagal",
        screenshot: shots,
      });
    }
    lines.push(
      `| ${b.no} | ${b.scenario} | ${b.uiSteps ?? "-"} | ${dur} | ${flag} | ${b.expected} | ${b.actual} | ${shots} | ${ok ? "✅ Lulus" : "❌ Gagal"} |`
    );
  }
  lines.push("");

  lines.push("## 3. Daftar Kegagalan");
  lines.push("");
  if (failures.length === 0) {
    lines.push("Tidak ada kegagalan. Semua skenario dan halaman lulus ✅.");
  } else {
    for (const f of failures) {
      lines.push(
        `- **${f.scope}**: ${f.message} (Screenshot: ${f.screenshot})`
      );
    }
  }
  lines.push("");

  fs.writeFileSync(SUMMARY_MD, lines.join("\n"), "utf-8");
}
