import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import path from "node:path";
import { getRoleAuth, setAuthToken } from "../helpers/auth.js";

const REPORT_PATH = path.resolve(process.cwd(), "e2e/reports/contrast-report.json");
fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });

const ROLE_PAGES = [
  {
    role: "guest",
    pages: ["/auth/login"],
  },
  {
    role: "super-admin",
    pages: [
      "/admin/dashboard",
      "/admin/employees",
      "/admin/employees/create",
      "/admin/locations",
      "/admin/departments",
      "/admin/projects",
      "/admin/attendances",
      "/admin/payroll",
      "/admin/reports",
      "/admin/brand-protection",
      "/admin/audit-user",
      "/admin/roles",
      "/admin/settings",
    ],
  },
  {
    role: "admin",
    pages: [
      "/admin/dashboard",
      "/admin/employees",
      "/admin/locations",
      "/admin/projects",
      "/admin/attendances",
      "/admin/payroll",
      "/admin/reports",
    ],
  },
  {
    role: "hr",
    pages: [
      "/admin/dashboard",
      "/admin/employees",
      "/admin/employees/create",
      "/admin/locations",
      "/admin/attendances",
    ],
  },
  {
    role: "finance",
    pages: ["/admin/dashboard", "/admin/payroll", "/admin/reports"],
  },
  {
    role: "manager",
    pages: ["/admin/dashboard", "/admin/my-team", "/admin/attendances"],
  },
  {
    role: "security",
    pages: [
      "/admin/dashboard",
      "/admin/brand-protection",
      "/admin/audit-user",
    ],
  },
  {
    role: "employee",
    pages: [
      "/admin/dashboard",
      "/admin/my-profile",
      "/admin/my-profile/edit",
      "/admin/my-team",
      "/admin/attendance/my-attendances",
      "/admin/my-payslips",
    ],
  },
];

const THEMES = ["dark", "light"];
const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 375, height: 812 },
];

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
  await page.waitForTimeout(150);
}

/**
 * Custom DOM check for invisible/nearly-invisible text (contrast ratio < 3.0)
 * between computed text color and nearest opaque ancestor background color.
 */
async function checkInvisibleText(page) {
  return page.evaluate(() => {
    const parseColor = (str) => {
      if (!str) return null;
      const m = str.match(
        /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/
      );
      if (!m) return null;
      return {
        r: Number(m[1]),
        g: Number(m[2]),
        b: Number(m[3]),
        a: m[4] === undefined ? 1 : Number(m[4]),
      };
    };

    const blend = (fg, bg) => {
      const a = fg.a;
      return {
        r: Math.round(fg.r * a + bg.r * (1 - a)),
        g: Math.round(fg.g * a + bg.g * (1 - a)),
        b: Math.round(fg.b * a + bg.b * (1 - a)),
        a: 1,
      };
    };

    const relLum = ({ r, g, b }) => {
      const toLin = (c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
    };

    const contrastRatio = (c1, c2) => {
      const l1 = relLum(c1);
      const l2 = relLum(c2);
      const lighter = Math.max(l1, l2);
      const darker = Math.min(l1, l2);
      return (lighter + 0.05) / (darker + 0.05);
    };

    const getEffectiveBg = (el) => {
      const layers = [];
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const cs = getComputedStyle(cur);
        if (cs.backgroundImage && cs.backgroundImage !== "none") {
          return null; // Handled by axe-core; gradient/image background
        }
        const bg = parseColor(cs.backgroundColor);
        if (bg && bg.a > 0) {
          layers.push(bg);
          if (bg.a >= 0.99) break;
        }
        cur = cur.parentElement;
      }
      const isDark = document.documentElement.classList.contains("dark");
      let base = isDark
        ? { r: 15, g: 23, b: 42, a: 1 }
        : { r: 255, g: 255, b: 255, a: 1 };
      for (let i = layers.length - 1; i >= 0; i--) {
        base = blend(layers[i], base);
      }
      return base;
    };

    const issues = [];
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT
    );
    const seen = new Set();
    let node;
    while ((node = walker.nextNode())) {
      const text = (node.nodeValue || "").trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || seen.has(el)) continue;
      seen.add(el);

      const style = getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        parseFloat(style.opacity) < 0.2
      ) {
        continue;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) continue;
      if (el.closest("svg, .apexcharts-canvas, [aria-hidden='true']")) continue;

      const fgRaw = parseColor(style.color);
      if (!fgRaw || fgRaw.a === 0) continue;
      const bg = getEffectiveBg(el);
      if (!bg) continue;
      const fg = fgRaw.a < 1 ? blend(fgRaw, bg) : fgRaw;
      const ratio = contrastRatio(fg, bg);

      if (ratio < 3.0) {
        issues.push({
          text: text.slice(0, 60),
          tag: el.tagName.toLowerCase(),
          classes: (el.className && typeof el.className === "string"
            ? el.className
            : ""
          ).slice(0, 100),
          fg: `rgb(${fg.r},${fg.g},${fg.b})`,
          bg: `rgb(${bg.r},${bg.g},${bg.b})`,
          ratio: Number(ratio.toFixed(2)),
        });
      }
    }
    return issues;
  });
}

const allResults = [];

test.describe("Automated Color Contrast & Dark Mode Audit", () => {
  test.setTimeout(180_000);

  for (const group of ROLE_PAGES) {
    test(`Contrast audit [${group.role}] (dark & light, 1440px & 375px)`, async ({
      page,
      request,
    }) => {
      if (group.role !== "guest") {
        const auth = await getRoleAuth(request, group.role);
        expect(
          auth.token,
          `Token must be available for role ${group.role}`
        ).toBeTruthy();
        await setAuthToken(page, auth.token);
      } else {
        await page.context().clearCookies();
      }

      const failures = [];

      for (const route of group.pages) {
        await page.setViewportSize({ width: 1440, height: 900 });
        await page.goto(route, { waitUntil: "domcontentloaded" });
        await page
          .waitForLoadState("networkidle", { timeout: 6000 })
          .catch(() => {});
        await page.waitForTimeout(350);

        for (const theme of THEMES) {
          await applyTheme(page, theme);
          for (const vp of VIEWPORTS) {
            await page.setViewportSize({ width: vp.width, height: vp.height });
            await page.waitForTimeout(120);

            const axeResults = await new AxeBuilder({ page })
              .withRules(["color-contrast"])
              .exclude(".apexcharts-canvas")
              .analyze();

            const seriousAxe = axeResults.violations.filter(
              (v) => v.impact === "serious" || v.impact === "critical"
            );
            const axeNodeCount = seriousAxe.reduce(
              (sum, v) => sum + v.nodes.length,
              0
            );
            const sampleAxe = seriousAxe.flatMap((v) =>
              v.nodes.slice(0, 8).map((n) => ({
                target: n.target.join(" "),
                summary: n.failureSummary?.split("\n")[1]?.trim() || n.html.slice(0, 80),
                html: n.html.slice(0, 120),
              }))
            );

            const invisibleText = await checkInvisibleText(page);

            const entry = {
              role: group.role,
              route,
              theme,
              viewport: `${vp.width}x${vp.height}`,
              axeViolations: axeNodeCount,
              invisibleTextCount: invisibleText.length,
              sampleAxe: sampleAxe.slice(0, 8),
              sampleInvisible: invisibleText.slice(0, 8),
            };
            allResults.push(entry);

            if (axeNodeCount > 0 || invisibleText.length > 0) {
              failures.push(entry);
            }
          }
        }
      }

      fs.writeFileSync(REPORT_PATH, JSON.stringify(allResults, null, 2));

      if (process.env.CONTRAST_BASELINE !== "1") {
        expect(
          failures,
          `Contrast violations found for ${group.role}:\n${JSON.stringify(
            failures.slice(0, 6),
            null,
            2
          )}`
        ).toHaveLength(0);
      }
    });
  }
});
