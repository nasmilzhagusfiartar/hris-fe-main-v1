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

// Minimum expected sidebar routes per role based on docs/audit/2026-12-01-full-audit.md
const MIN_PAGES_PER_ROLE = {
  "super-admin": 10,
  admin: 8,
  hr: 6,
  finance: 4,
  manager: 4,
  security: 3,
  employee: 4,
};

// Forbidden routes & API endpoints per role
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

const DESTRUCTIVE_OR_MUTATING_RE =
  /delete|hapus|deactivate|nonaktif|activate|aktif|reset mfa|mark as paid|logout|keluar|remove|export|download|pdf|excel|submit|save|simpan|create|add|tambah|clock|check|generate|run scan|scan now|trigger|approve|reject|setujui|tolak|confirm|konfirmasi|edit|ubah/i;

const allMatrixRows = [];

async function applyTheme(page, theme) {
  await page.evaluate((t) => {
    try {
      localStorage.setItem("hip_theme", t);
    } catch {
      // ignore
    }
    const root = document.documentElement;
    if (t === "dark") {
      root.classList.add("dark");
      root.style.colorScheme = "dark";
    } else {
      root.classList.remove("dark");
      root.style.colorScheme = "light";
    }
  }, theme);
  await page.waitForTimeout(120);
}

async function checkBrokenImages(page) {
  return page.evaluate(() => {
    const broken = [];
    for (const img of Array.from(document.images)) {
      const style = getComputedStyle(img);
      if (style.display === "none" || style.visibility === "hidden") continue;
      if (img.complete && img.naturalWidth === 0) {
        broken.push(img.getAttribute("src") || img.alt || "(no-src)");
      }
    }
    return broken;
  });
}

test.describe("Smoke Crawler Otomatis — Semua 7 Role (Light & Dark + Mobile Drawer)", () => {
  test.afterAll(() => {
    saveSmokeResults(allMatrixRows);
  });

  for (const role of ROLES) {
    test(`Crawler role: ${role} — semua menu sidebar, mobile drawer, tombol aman, gambar, light/dark & 403`, async ({
      page,
      request,
    }) => {
      test.setTimeout(240_000);
      const { token } = await getRoleAuth(request, role);
      expect(token, `Token untuk role ${role} harus tersedia`).toBeTruthy();

      await setAuthToken(page, token);
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto("/admin/dashboard", { waitUntil: "domcontentloaded" });
      await page
        .waitForLoadState("networkidle", { timeout: 6000 })
        .catch(() => {});
      await page.waitForTimeout(450);

      // 1. Kumpulkan semua link menu sidebar desktop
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

      const minExpected = MIN_PAGES_PER_ROLE[role] || 3;
      console.log(
        `[Crawler:${role}] Desktop sidebar links (${sidebarLinks.length}, min=${minExpected}): ${sidebarLinks.join(", ")}`
      );
      expect(
        sidebarLinks.length,
        `[${role}] Jumlah link sidebar (${sidebarLinks.length}) kurang dari minimum (${minExpected}): ${sidebarLinks.join(", ")}`
      ).toBeGreaterThanOrEqual(minExpected);

      // 1b. Verifikasi mobile drawer (375px): buka drawer lalu kumpulkan link
      await page.setViewportSize({ width: 375, height: 812 });
      await page.waitForTimeout(180);
      const drawerToggle = page.locator('button[aria-label="Toggle sidebar"]');
      await expect(drawerToggle).toBeVisible();
      await drawerToggle.click();
      await page.waitForTimeout(250);

      const mobileLinks = await page.evaluate(() => {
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
      expect(
        mobileLinks.length,
        `[${role}] Mobile drawer links (${mobileLinks.length}) kurang dari minimum (${minExpected})`
      ).toBeGreaterThanOrEqual(minExpected);

      await page.keyboard.press("Escape");
      await page.waitForTimeout(180);

      // 2. Crawl setiap halaman dari sidebar
      for (const routePath of sidebarLinks) {
        const consoleErrors = [];
        const failedRequests = [];
        const clickFailureMessages = [];
        const brokenImageUrls = [];

        const onConsole = (msg) => {
          if (msg.type() === "error") {
            const txt = msg.text();
            const locUrl = msg.location()?.url || "";
            // Hanya abaikan favicon dan 404 spesifik pada /attendances/last-attendance
            const isAllowedLastAttendance404 =
              (txt.includes("404") || txt.includes("Not Found")) &&
              (txt.includes("last-attendance") ||
                locUrl.includes("last-attendance"));
            if (
              !txt.includes("favicon") &&
              !locUrl.includes("favicon") &&
              !isAllowedLastAttendance404
            ) {
              consoleErrors.push(locUrl ? `${txt} (${locUrl})` : txt);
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
        await page
          .waitForLoadState("networkidle", { timeout: 6000 })
          .catch(() => {});
        await page.waitForTimeout(350);

        const loaded = await page.evaluate(
          () => document.body.innerText.trim().length > 0
        );

        // Cek di mode light DAN dark: gambar rusak + overflow horizontal di 375, 1100, 1440
        const widths = { 375: 0, 1100: 0, 1440: 0 };
        for (const theme of ["light", "dark"]) {
          await applyTheme(page, theme);
          const broken = await checkBrokenImages(page);
          for (const b of broken) {
            if (!brokenImageUrls.includes(b)) brokenImageUrls.push(b);
          }

          if (theme === "light") {
            for (const w of [375, 1100, 1440]) {
              await page.setViewportSize({ width: w, height: 900 });
              await page.waitForTimeout(120);
              widths[w] = await page.evaluate(() =>
                Math.max(
                  0,
                  document.documentElement.scrollWidth - window.innerWidth,
                  document.body.scrollWidth - window.innerWidth
                )
              );
            }
            await page.setViewportSize({ width: 1440, height: 900 });
          }
        }
        await applyTheme(page, "light");

        // Klik semua tombol interaktif aman (tab, filter, pagination) dan catat kegagalan klik!
        let buttonsTested = 0;
        const safeButtons = page.locator("main button:visible");
        const btnCount = Math.min(await safeButtons.count(), 15);
        for (let i = 0; i < btnCount && buttonsTested < 5; i++) {
          const btn = safeButtons.nth(i);
          const visible = await btn.isVisible().catch(() => false);
          if (!visible) continue;
          const text = ((await btn.innerText().catch(() => "")) || "").trim();
          const ariaLabel =
            ((await btn.getAttribute("aria-label").catch(() => "")) || "").trim();
          const label = text || ariaLabel;
          const disabled = await btn.isDisabled().catch(() => true);
          if (!label || disabled || DESTRUCTIVE_OR_MUTATING_RE.test(label)) {
            continue;
          }
          // Hanya klik tombol tab, filter, pagination, atau detail aman
          if (
            /^(all|teams|projects|vendors|overview|attendance|employees|payroll|activity|locations|monitored|impersonation|ssl|dns|breach|audit|next|prev|previous|\d+|reset|clear|filter|active|inactive|pending|approved|rejected|today|week|month)/i.test(
              label
            )
          ) {
            try {
              await btn.click({ timeout: 2500 });
              await page.waitForTimeout(180);
              buttonsTested++;
              // Jika tombol membuka modal/dialog, tutup dengan Escape agar tidak menghalangi tombol berikutnya
              const modalClose = page.locator(
                '[role="dialog"] button:has-text("Close"), [role="dialog"] button:has-text("Cancel"), [role="dialog"] button[aria-label*="Close" i]'
              );
              if ((await modalClose.count()) > 0) {
                await page.keyboard.press("Escape");
                await page.waitForTimeout(150);
              }
            } catch (err) {
              clickFailureMessages.push(
                `Click failed on "${label}": ${err?.message?.split("\n")[0] || err}`
              );
            }
          }
        }

        page.off("console", onConsole);
        page.off("response", onResponse);

        const passed =
          loaded &&
          consoleErrors.length === 0 &&
          failedRequests.length === 0 &&
          brokenImageUrls.length === 0 &&
          clickFailureMessages.length === 0 &&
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
          mobileLinks: mobileLinks.length,
          themes: "light+dark",
          loaded,
          buttonsTested,
          clickFailures: clickFailureMessages.length,
          brokenImages: brokenImageUrls.length,
          consoleErrors: consoleErrors.length,
          failedRequests: failedRequests.length,
          w375: widths[375],
          w1100: widths[1100],
          w1440: widths[1440],
          status: passed ? "PASS" : "FAIL",
          errorMessage: [
            ...consoleErrors,
            ...failedRequests,
            ...brokenImageUrls.map((u) => `broken-img:${u}`),
            ...clickFailureMessages,
          ].join(" | "),
          screenshot: shot,
        });

        expect(
          passed,
          `[${role}] ${routePath} gagal: console=${JSON.stringify(consoleErrors)}, api=${JSON.stringify(failedRequests)}, brokenImgs=${JSON.stringify(brokenImageUrls)}, clicks=${JSON.stringify(clickFailureMessages)}, overflow=${JSON.stringify(widths)}`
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
