import { readdir, rm } from "node:fs/promises";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const projectRoot = resolve(import.meta.dirname, "..");
const outputRoot = join(projectRoot, ".test-dist");
const typeScriptBin = join(
  projectRoot,
  "node_modules",
  "typescript",
  "bin",
  "tsc",
);

await rm(outputRoot, { recursive: true, force: true });

const compile = spawnSync(
  process.execPath,
  [typeScriptBin, "-p", "tsconfig.test.json"],
  { cwd: projectRoot, stdio: "inherit" },
);

if (compile.status !== 0) {
  process.exit(compile.status ?? 1);
}

async function collectTests(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await collectTests(path)));
    } else if (entry.name.endsWith(".test.js")) {
      files.push(path);
    }
  }
  return files;
}

const filters = process.argv.slice(2).map((value) => value.toLowerCase());
const allTests = (await collectTests(join(outputRoot, "test"))).sort();
const selected =
  filters.length === 0
    ? allTests
    : allTests.filter((path) =>
        filters.some((filter) => path.toLowerCase().includes(filter)),
      );

if (selected.length === 0) {
  console.error("No tests matched: " + filters.join(", "));
  process.exit(1);
}

const test = spawnSync(process.execPath, ["--test", ...selected], {
  cwd: projectRoot,
  stdio: "inherit",
});
process.exit(test.status ?? 1);
