import fs from "node:fs";
import path from "node:path";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "e2e/screenshots");
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

export const API_URL =
  process.env.E2E_API_URL || "http://localhost:8001/api/v1";

export async function snap(page, filename) {
  const safe = filename.replace(/[^a-z0-9_.-]/gi, "_");
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, `${safe}.png`),
    fullPage: false,
  });
}

export async function loginViaUi(page, email, password) {
  if (!email || !password) {
    throw new Error(
      `Missing E2E credentials in e2e/.env.e2e for ${email || "unknown"}`
    );
  }
  await page.context().clearCookies();
  await page.goto("/auth/login");
  await page.locator('input[type="email"], input#email').first().fill(email);
  await page
    .locator('input[type="password"], input#password')
    .first()
    .fill(password);
  await page.locator('button[type="submit"]').click();
  await page.waitForURL((url) => !url.pathname.includes("/auth/login"), {
    timeout: 20_000,
  });

  // Cache the cookie token obtained via UI login so subsequent tests reuse it without hitting login throttle
  const cookies = await page.context().cookies();
  const tokenCookie = cookies.find((c) => c.name === "token");
  if (tokenCookie?.value) {
    tokenCache.set(`${email}:${password}`, {
      status: 200,
      json: { data: { token: tokenCookie.value } },
      token: tokenCookie.value,
    });
  }
}

const tokenCache = new Map();

export async function apiLoginToken(request, email, password, { bypassCache = false } = {}) {
  const key = `${email}:${password}`;
  if (!bypassCache && tokenCache.has(key)) {
    return tokenCache.get(key);
  }
  const res = await request.post(`${API_URL}/login`, {
    data: { email, password },
    headers: { Accept: "application/json" },
  });
  const json = await res.json();
  const result = { status: res.status(), json, token: json?.data?.token || null };
  if (result.token && !bypassCache) {
    tokenCache.set(key, result);
  }
  return result;
}

export async function setAuthToken(page, token) {
  await page.context().clearCookies();
  await page.context().addCookies([
    { name: "token", value: token, domain: "localhost", path: "/" },
  ]);
}
