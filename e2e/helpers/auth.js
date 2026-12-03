import fs from "node:fs";
import path from "node:path";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "e2e/screenshots");
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

export const API_URL =
  process.env.E2E_API_URL || "http://localhost:8001/api/v1";

const tokenCache = new Map();

export async function snap(page, filename) {
  const safe = filename.replace(/[^a-z0-9_.-]/gi, "_");
  const fullPath = path.join(SCREENSHOT_DIR, `${safe}.png`);
  await page.screenshot({ path: fullPath, fullPage: false, timeout: 8000 }).catch(() => {});
  return `e2e/screenshots/${safe}.png`;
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

export async function apiLoginToken(
  request,
  email,
  password,
  { bypassCache = false } = {}
) {
  const key = `${email}:${password}`;
  if (!bypassCache && tokenCache.has(key)) {
    return tokenCache.get(key);
  }
  const res = await request.post(`${API_URL}/login`, {
    data: { email, password },
    headers: { Accept: "application/json" },
  });
  const json = await res.json();
  const result = {
    status: res.status(),
    json,
    token: json?.data?.token || null,
  };
  if (result.token && !bypassCache) {
    tokenCache.set(key, result);
  }
  return result;
}

const ROLE_ENV_MAP = {
  "super-admin": {
    email: "E2E_SUPERADMIN_EMAIL",
    pass: "E2E_SUPERADMIN_PASSWORD",
    token: "E2E_SUPERADMIN_TOKEN",
  },
  admin: {
    email: "E2E_ADMIN_EMAIL",
    pass: "E2E_ADMIN_PASSWORD",
    token: "E2E_ADMIN_TOKEN",
  },
  hr: { email: "E2E_HR_EMAIL", pass: "E2E_HR_PASSWORD", token: "E2E_HR_TOKEN" },
  finance: {
    email: "E2E_FINANCE_EMAIL",
    pass: "E2E_FINANCE_PASSWORD",
    token: "E2E_FINANCE_TOKEN",
  },
  manager: {
    email: "E2E_MANAGER_EMAIL",
    pass: "E2E_MANAGER_PASSWORD",
    token: "E2E_MANAGER_TOKEN",
  },
  security: {
    email: "E2E_SECURITY_EMAIL",
    pass: "E2E_SECURITY_PASSWORD",
    token: "E2E_SECURITY_TOKEN",
  },
  employee: {
    email: "E2E_EMPLOYEE_EMAIL",
    pass: "E2E_EMPLOYEE_PASSWORD",
    token: "E2E_EMPLOYEE_TOKEN",
  },
};

export async function getRoleAuth(request, role) {
  const cfg = ROLE_ENV_MAP[role];
  if (!cfg) throw new Error(`Unknown role: ${role}`);

  const envToken = process.env[cfg.token];
  if (envToken) {
    return { token: envToken, email: process.env[cfg.email] };
  }
  const email = process.env[cfg.email];
  const pass = process.env[cfg.pass];
  const res = await apiLoginToken(request, email, pass);
  return { token: res.token, json: res.json, email };
}

export async function setAuthToken(page, token) {
  await page.context().clearCookies();
  await page.context().addCookies([
    { name: "token", value: token, domain: "localhost", path: "/" },
  ]);
}
