import { readFile, readdir } from "node:fs/promises";
import { extname, join, relative, resolve } from "node:path";

const projectRoot = resolve(import.meta.dirname, "..");
const checkedExtensions = new Set([
  ".json",
  ".md",
  ".mjs",
  ".ts",
  ".yaml",
  ".yml",
]);
const ignoredDirectories = new Set([
  ".git",
  ".test-dist",
  "dist",
  "node_modules",
]);

async function collect(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.isDirectory() && ignoredDirectories.has(entry.name)) {
      continue;
    }
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collect(path)));
    } else if (checkedExtensions.has(extname(entry.name))) {
      files.push(path);
    }
  }
  return files;
}

const violations = [];
for (const path of (await collect(projectRoot)).sort()) {
  const content = await readFile(path, "utf8");
  const name = relative(projectRoot, path).replaceAll("\\", "/");
  if (content.startsWith("\uFEFF")) {
    violations.push(name + ": UTF-8 BOM is not allowed");
  }
  if (content.includes("\r")) {
    violations.push(name + ": CRLF is not allowed; use LF");
  }
  if (!content.endsWith("\n")) {
    violations.push(name + ": final newline is required");
  }
  content.split("\n").forEach((line, index) => {
    if (/[ \t]+$/.test(line)) {
      violations.push(name + ":" + (index + 1) + ": trailing whitespace");
    }
  });
}

if (violations.length > 0) {
  violations.forEach((violation) => console.error(violation));
  process.exit(1);
}
console.log("Format gate passed: UTF-8/LF, final newlines, no trailing spaces.");
