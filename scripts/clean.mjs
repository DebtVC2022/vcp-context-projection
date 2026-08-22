import { rm } from "node:fs/promises";
import { basename, resolve } from "node:path";

const projectRoot = resolve(import.meta.dirname, "..");
const allowed = new Set(["dist", ".test-dist"]);
const requested = process.argv.slice(2);

for (const name of requested) {
  if (!allowed.has(name) || basename(name) !== name) {
    throw new Error("Refusing to remove unexpected path: " + name);
  }
  await rm(resolve(projectRoot, name), { recursive: true, force: true });
}
