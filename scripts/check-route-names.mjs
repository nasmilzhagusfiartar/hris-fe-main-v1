import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const ROOT = process.cwd();
const ROUTER_DIR = path.join(ROOT, "src", "router");
const SRC_DIR = path.join(ROOT, "src");

function walk(dir, exts) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full, exts));
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

// 1. Collect all registered route names in src/router/**
const registeredRoutes = new Set();
const routerFiles = walk(ROUTER_DIR, [".js", ".ts"]);

for (const file of routerFiles) {
  const content = fs.readFileSync(file, "utf8");
  const lines = content.split(/\r?\n/);
  for (const line of lines) {
    // Match route definitions like: name: 'admin.dashboard' or name: "login"
    // Exclude return/next/push/replace calls inside navigation guards
    if (/(?:return|next|push|replace)\s*\(/.test(line)) continue;
    const match = line.match(/\bname\s*:\s*(['"])([^'"]+)\1/);
    if (match) {
      registeredRoutes.add(match[2]);
    }
  }
}

if (registeredRoutes.size === 0) {
  console.error("ERROR: No registered routes found in src/router/**.");
  process.exit(1);
}

// 2. Scan all src/** files for route references in router.push / router.replace / :to / route objects
const srcFiles = walk(SRC_DIR, [".vue", ".js", ".ts"]);
const invalidUsages = [];

// Strip HTML comments (<!-- ... -->) and JS single-line comments to avoid false positives on commented-out code
function stripComments(text) {
  return text
    .replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
}

const patterns = [
  // router.push({ name: '...' }) / router.replace({ name: '...' }) / next({ name: '...' }) / return { name: '...' }
  /(?:router\.(?:push|replace)|next|beforeEnter[\s\S]{0,60}?return)\s*\(?\s*\{[^{}]*?\bname\s*:\s*(['"])([^'"]+)\1/g,
  // :to="{ name: '...' }" or :to='{ name: "..." }'
  /:to\s*=\s*(["'])\s*\{[^{}]*?\bname\s*:\s*(['"])([^'"]+)\2/g,
  // route: { name: '...' } or to: { name: '...' } (used in menu/quickActions/search configs)
  /\b(?:route|to)\s*:\s*\{[^{}]*?\bname\s*:\s*(['"])([^'"]+)\1/g,
];

function getLineNumber(text, index) {
  let line = 1;
  for (let i = 0; i < index; i++) {
    if (text.charCodeAt(i) === 10) line++;
  }
  return line;
}

for (const file of srcFiles) {
  const raw = fs.readFileSync(file, "utf8");
  const cleaned = stripComments(raw);
  const relPath = path.relative(ROOT, file).replace(/\\/g, "/");
  const lines = cleaned.split(/\r?\n/);

  for (const regex of patterns) {
    regex.lastIndex = 0;
    let m;
    while ((m = regex.exec(cleaned)) !== null) {
      const routeName = m[3] || m[2];
      const lineNum = getLineNumber(cleaned, m.index);
      const lineText = lines[lineNum - 1] || "";
      if (lineText.trim().startsWith("//")) continue;

      if (!registeredRoutes.has(routeName)) {
        invalidUsages.push({
          file: relPath,
          line: lineNum,
          routeName,
        });
      }
    }
  }
}

if (invalidUsages.length > 0) {
  console.error(
    `Found ${invalidUsages.length} unregistered route name reference(s):`
  );
  for (const item of invalidUsages) {
    console.error(`  - ${item.file}:${item.line} -> "${item.routeName}"`);
  }
  process.exit(1);
}

console.log(
  `OK: All route name references are valid (${registeredRoutes.size} registered routes checked across ${srcFiles.length} files).`
);
