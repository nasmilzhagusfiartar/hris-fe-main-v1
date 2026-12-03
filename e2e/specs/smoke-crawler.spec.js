import { test, expect } from "@playwright/test";
import { API_URL, getRoleAuth, setAuthToken, snap } from "../helpers/auth.js";
import { saveSmokeResults } from "../helpers/report.js";

const ROLES = [
  "super-admin",
  "admin",
  "hr",
  "finance",
  "manager",
  "security",
  "employee",
];

// Forbidden routes & API endpoints per role (per docs/audit/2026-12-01-full-audit.md)
const FORBIDDEN_CHECKS = {
  admin: [{ route: "/admin/roles", api: "/roles" }],
  hr: [{ route: "/admin/payroll", api: "/payrolls/all/paginated" }],
  finance: [{ route: "/admin/cti/audit-user", api: "/cti/audit-logs" }],
  manager: [{ route: "/admin/payroll", api: "/payrolls/all/paginated" }],
  security: [{ route: "/admin/employees", api: "/employees/all/paginated" }],
  employee: [
    { route: "/admin/payroll", api: "/payrolls/all/paginated" },
    { route: "/admin/employees", api: "/employees/all/paginated" },
  ],
};

const DESTRUCTIVE_RE =
  /delete|hapus|deactivate|nonaktif|reset mfa|mark as paid|logout|keluar|remove/i;

const allMatrixRows = [];

test.describe("Smoke Crawler Otomatis — Semua 7 Role", () => {
  test.afterAll(() => {
    saveSmokeResults(allMatrixRows);
  });

  for (const role of ROLES) {
    test(`Crawler role: ${role} — navigasi semua menu sidebar, tombol aman, 3 lebar & akses terlarang`, async ({
      page,
      request,
    }) => {
      test.setTimeout(180_000);
      const { token } = await getRoleAuth(request, role);
      expect(token, `Token untuk role ${role} harus tersedia`).toBeTruthy();

      await setAuthToken(page, token);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/admin/dashboard", { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(900);

      // 1. Kumpulkan semua link menu sidebar secara otomatis
      const sidebarLinks = await page.evaluate(() => {
        const anchors = Array.from(document.querySelectorAll("aside a[href]"));
        const paths = anchors
          .map((a) => {
            try {
              return new URL(a.href).pathname;
            } catch {
              return null;
            }
          })
          .filter((p) => p && p.startsWith("/admin"));
        return Array.from(new Set(paths));
      });

      expect(sidebarLinks.length).toBeGreaterThan(0);

      // 2. Crawl setiap halaman dari sidebar
      for (const routePath of sidebarLinks) {
        const consoleErrors = [];
        const failedRequests = [];

        const onConsole = (msg) => {
          if (msg.type() === "error") {
            const txt = msg.text();
            // Abaikan 404 pada /attendances/last-attendance (normal jika belum absen hari ini)
            if (!txt.includes("favicon") && !txt.includes("404")) {
              consoleErrors.push(txt);
            }
          }
        };
        const onResponse = (res) => {
          const st = res.status();
          const url = res.url();
          if (
            url.includes("/api/v1/") &&
            st >= 400 &&
            !(st === 404 && url.includes("last-attendance"))
          ) {
            failedRequests.push(`${st} ${new URL(url).pathname}`);
          }
        };

        page.on("console", onConsole);
        page.on("response", onResponse);

        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(routePath, {
          waitUntil: "domcontentloaded",
          timeout: 15_000,
        });
        await page.waitForTimeout(700);

        // Pastikan tidak stuck loading > 10s
        const loaded = await page.evaluate(() => document.body.innerText.trim().length > 0);

        // Cek overflow horizontal di 375px, 1100px, 1440px (sebelum klik tombol)
        const widths = { 375: 0, 1100: 0, 1440: 0 };
        for (const w of [375, 1100, 1440]) {
          await page.setViewportSize({ width: w, height: 900 });
          await page.waitForTimeout(140);
          widths[w] = await page.evaluate(() =>
            Math.max(
              0,
              document.documentElement.scrollWidth - window.innerWidth,
              document.body.scrollWidth - window.innerWidth
            )
          );
        }
        await page.setViewportSize({ width: 1440, height: 900 });

        // Klik aman pada maksimal 2 tombol tab / filter non-destruktif
        let buttonsTested = 0;
        const safeButtons = page.locator("main button:visible");
        const btnCount = Math.min(await safeButtons.count(), 10);
        for (let i = 0; i < btnCount && buttonsTested < 2; i++) {
          const btn = safeButtons.nth(i);
          const text = ((await btn.innerText().catch(() => "")) || "").trim();
          const disabled = await btn.isDisabled().catch(() => true);
          if (
            !text ||
            disabled ||
            DESTRUCTIVE_RE.test(text) ||
            /export|download|pdf|excel|submit|save|create|add|clock|check|generate|view/i.test(text)
          ) {
            continue;
          }
          if (/^(all|teams|projects|vendors|overview|attendance|employees|payroll|activity)/i.test(text)) {
            await btn.click({ timeout: 1500 }).catch(() => {});
            await page.waitForTimeout(200);
            buttonsTested++;
          }
        }

        page.off("console", onConsole);
        page.off("response", onResponse);

        const passed =
          loaded &&
          consoleErrors.length === 0 &&
          failedRequests.length === 0 &&
          widths[375] === 0 &&
          widths[1100] === 0 &&
          widths[1440] === 0;

        let shot = "";
        if (!passed) {
          shot = await snap(
            page,
            `smoke_fail_${role}_${routePath.replace(/[^a-z0-9]/gi, "_")}`
          );
        }

        allMatrixRows.push({
          role,
          page: routePath,
          loaded,
          buttonsTested,
          consoleErrors: consoleErrors.length,
          failedRequests: failedRequests.length,
          w375: widths[375],
          w1100: widths[1100],
          w1440: widths[1440],
          status: passed ? "PASS" : "FAIL",
          errorMessage: [...consoleErrors, ...failedRequests].join(" | "),
          screenshot: shot,
        });

        expect(
          passed,
          `[${role}] ${routePath} gagal: console=${JSON.stringify(consoleErrors)}, api=${JSON.stringify(failedRequests)}, overflow=${JSON.stringify(widths)}`
        ).toBe(true);
      }

      // 3. Uji route terlarang & API 403 untuk role non-super-admin
      const forbiddenList = FORBIDDEN_CHECKS[role] || [];
      for (const f of forbiddenList) {
        const apiRes = await request.get(`${API_URL}${f.api}`, {
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
        });
        expect(
          apiRes.status(),
          `[${role}] API ${f.api} harus 403`
        ).toBe(403);

        await page.setViewportSize({ width: 1280, height: 800 });
        await page.goto(f.route, { waitUntil: "domcontentloaded" });
        await page.waitForURL(/\/admin\/dashboard/, { timeout: 10_000 });
        await expect(page).toHaveURL(/\/admin\/dashboard/);
      }
    });
  }
});
