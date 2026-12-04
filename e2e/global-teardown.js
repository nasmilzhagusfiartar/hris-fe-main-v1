import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/**
 * Playwright global teardown:
 * Automatically runs `php artisan e2e:cleanup` on the backend after test suites finish
 * so no E2E-prefixed stores, teams, users, projects, or tokens remain in the dev database.
 */
export default async function globalTeardown() {
  if (process.env.E2E_SKIP_CLEANUP === "1") {
    return;
  }

  const dockerContainer = process.env.E2E_DOCKER_CONTAINER || "hris-api-main-web-1";
  const localApiDir =
    process.env.E2E_API_DIR || path.resolve(process.cwd(), "../hris-api-main");

  try {
    const out = execSync(`docker exec ${dockerContainer} php artisan e2e:cleanup`, {
      stdio: "pipe",
      timeout: 30_000,
    })
      .toString()
      .trim();
    console.log(`[globalTeardown] ${out}`);
    return;
  } catch {
    // Fallback to local php artisan if Docker container is not used
  }

  if (fs.existsSync(path.join(localApiDir, "artisan"))) {
    try {
      const out = execSync("php artisan e2e:cleanup", {
        cwd: localApiDir,
        stdio: "pipe",
        timeout: 30_000,
      })
        .toString()
        .trim();
      console.log(`[globalTeardown] ${out}`);
    } catch (err) {
      console.warn(
        `[globalTeardown] Failed to run php artisan e2e:cleanup: ${err?.message || err}`
      );
    }
  }
}
