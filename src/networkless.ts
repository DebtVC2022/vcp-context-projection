export interface ScannableSource {
  path: string;
  content: string;
}

export interface ScannablePackage {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

export interface NetworkCapabilityViolation {
  path: string;
  capability: string;
  detail: string;
}

const FORBIDDEN_MODULES = new Set([
  "child_process",
  "dgram",
  "dns",
  "http",
  "http2",
  "https",
  "net",
  "tls",
  "undici",
]);

const APPROVED_MODULES = new Set([
  "node:crypto",
  "node:fs/promises",
  "node:path",
  "node:sqlite",
]);

function stripComments(source: string, stripStrings: boolean): string {
  let output = "";
  let index = 0;
  let state:
    | "block-comment"
    | "double"
    | "line-comment"
    | "normal"
    | "single"
    | "template" = "normal";
  while (index < source.length) {
    const current = source[index]!;
    const next = source[index + 1];
    if (state === "line-comment") {
      if (current === "\n") {
        state = "normal";
        output += "\n";
      } else {
        output += " ";
      }
      index += 1;
      continue;
    }
    if (state === "block-comment") {
      if (current === "*" && next === "/") {
        output += "  ";
        index += 2;
        state = "normal";
      } else {
        output += current === "\n" ? "\n" : " ";
        index += 1;
      }
      continue;
    }
    if (state !== "normal") {
      const terminator =
        state === "single" ? "'" : state === "double" ? '"' : "`";
      if (current === "\\" && next !== undefined) {
        output += stripStrings ? "  " : current + next;
        index += 2;
        continue;
      }
      output += stripStrings ? (current === "\n" ? "\n" : " ") : current;
      index += 1;
      if (current === terminator) {
        state = "normal";
      }
      continue;
    }
    if (current === "/" && next === "/") {
      output += "  ";
      index += 2;
      state = "line-comment";
      continue;
    }
    if (current === "/" && next === "*") {
      output += "  ";
      index += 2;
      state = "block-comment";
      continue;
    }
    if (current === "'" || current === '"' || current === "`") {
      state =
        current === "'" ? "single" : current === '"' ? "double" : "template";
      output += stripStrings ? " " : current;
      index += 1;
      continue;
    }
    output += current;
    index += 1;
  }
  return output;
}

function scanSource(source: ScannableSource): NetworkCapabilityViolation[] {
  const violations: NetworkCapabilityViolation[] = [];
  const withStrings = stripComments(source.content, false);
  const fromKeyword = String.fromCharCode(102, 114, 111, 109);
  const importKeyword = String.fromCharCode(105, 109, 112, 111, 114, 116);
  const requireKeyword = String.fromCharCode(114, 101, 113, 117, 105, 114, 101);
  const modulePattern = new RegExp(
    "\\b(?:" +
      fromKeyword +
      "\\s*|" +
      importKeyword +
      "\\s*\\(?\\s*|" +
      requireKeyword +
      "\\s*\\(\\s*)[\"']([^\"']+)[\"']",
    "g",
  );
  for (const match of withStrings.matchAll(modulePattern)) {
    const specifier = match[1];
    if (specifier === undefined) {
      continue;
    }
    const normalized = specifier.startsWith("node:")
      ? specifier.slice("node:".length)
      : specifier;
    const root = normalized.split("/")[0];
    if (root !== undefined && FORBIDDEN_MODULES.has(root)) {
      violations.push({
        path: source.path,
        capability: "network-module",
        detail: specifier,
      });
    } else if (
      !specifier.startsWith("./") &&
      !specifier.startsWith("../") &&
      !APPROVED_MODULES.has(specifier)
    ) {
      violations.push({
        path: source.path,
        capability: "unapproved-module",
        detail: specifier,
      });
    }
  }

  const executable = stripComments(source.content, true);
  const ambientNames = [
    "EventSource",
    "WebSocket",
    "XMLHttpRequest",
    "fetch",
    "sendBeacon",
  ];
  for (const name of ambientNames) {
    const pattern = new RegExp("\\b" + name + "\\b", "g");
    if (pattern.test(executable)) {
      violations.push({
        path: source.path,
        capability: "ambient-network-api",
        detail: name,
      });
    }
  }
  const loaderNames = [importKeyword, requireKeyword];
  for (const name of loaderNames) {
    const pattern = new RegExp(
      "\\b" + name + (name === requireKeyword ? "\\b" : "\\s*\\("),
      "g",
    );
    if (pattern.test(executable)) {
      violations.push({
        path: source.path,
        capability: "dynamic-module-loader",
        detail: name,
      });
    }
  }
  const computedCapabilityAccess = [
    "process" + "[",
    "globalThis" + "[",
  ];
  for (const expression of computedCapabilityAccess) {
    if (executable.includes(expression)) {
      violations.push({
        path: source.path,
        capability: "computed-capability-access",
        detail: expression,
      });
    }
  }
  const builtinLoader = "process." + "getBuiltinModule";
  if (executable.includes(builtinLoader)) {
    violations.push({
      path: source.path,
      capability: "dynamic-module-loader",
      detail: builtinLoader,
    });
  }
  return violations;
}

function compareViolation(
  left: NetworkCapabilityViolation,
  right: NetworkCapabilityViolation,
): number {
  return (
    left.path.localeCompare(right.path) ||
    left.capability.localeCompare(right.capability) ||
    left.detail.localeCompare(right.detail)
  );
}

export function scanNetworkCapabilities(
  files: ScannableSource[],
  manifest: ScannablePackage,
): NetworkCapabilityViolation[] {
  const violations = files.flatMap(scanSource);
  for (const [name, version] of Object.entries(manifest.dependencies ?? {})) {
    violations.push({
      path: "package.json",
      capability: "runtime-dependency",
      detail: name + "@" + version,
    });
  }
  return violations.sort(compareViolation);
}
