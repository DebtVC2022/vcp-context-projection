import { readFile, readdir } from "node:fs/promises";
import { join, relative, resolve } from "node:path";

import { scanNetworkCapabilities } from "../dist/src/networkless.js";

const projectRoot = resolve(import.meta.dirname, "..");
const sourceRoot = join(projectRoot, "src");

async function sourceFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await sourceFiles(path)));
    } else if (entry.name.endsWith(".ts")) {
      files.push({
        path: relative(projectRoot, path).replaceAll("\\", "/"),
        content: await readFile(path, "utf8"),
      });
    }
  }
  return files;
}

const manifest = JSON.parse(
  await readFile(join(projectRoot, "package.json"), "utf8"),
);
const violations = scanNetworkCapabilities(await sourceFiles(sourceRoot), manifest);
if (violations.length > 0) {
  for (const violation of violations) {
    console.error(
      `${violation.path}: ${violation.capability}: ${violation.detail}`,
    );
  }
  process.exit(1);
}
console.log("Networkless gate passed: no SDK network capability or runtime dependency.");
