---
source: "scripts/networkless-scanner.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-26T16:09:16"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# networkless-scanner.ts

- Source file: [[scripts/networkless-scanner.ts|networkless-scanner.ts]]
- Folder index: [[scripts/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 7.45 KB
- Modified: 2026-08-26T16:23:17

## Summary
- Defines the release executable roots and conservatively scans their TypeScript ASTs.
- Permits only audited local modules and the narrow `process.argv` entrypoint access while keeping runtime module discovery forbidden.
- Rejects dependencies, optional/peer dependencies and both bundled-dependency aliases while leaving development-only dependencies outside the runtime boundary.
- Opening: import * as ts from "typescript-compiler-api";
- Keywords: node, path, capability, detail, const, source, violations, specifier, string, undefined

## Related files
- [[scripts/check-networkless.mjs.core|check-networkless.mjs.core.md]] - same folder
- [[scripts/run-tests.mjs.core|run-tests.mjs.core.md]] - same folder
- [[scripts/clean.mjs.core|clean.mjs.core.md]] - same folder
- [[scripts/check-format.mjs.core|check-format.mjs.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import * as ts from "typescript-compiler-api";

export interface ScannableSource {
  path: string;
  content: string;
}

export interface ScannablePackage {
  dependencies?: Record<string, string>;
  optionalDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
  bundleDependencies?: readonly string[] | boolean;
  bundledDependencies?: readonly string[] | boolean;
  devDependencies?: Record<string, string>;
}

export interface NetworkCapabilityViolation {
  path: string;
  capability: string;
  detail: string;
}

export const RELEASE_EXECUTABLE_ROOTS = [
  "src",
  "examples",
  "benchmarks",
] as const;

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

const AMBIENT_NETWORK_NAMES = new Set([
  "EventSource",
  "WebSocket",
  "XMLHttpRequest",
  "fetch",
  "sendBeacon",
]);

const RUNTIME_DISCOVERY_NAMES = new Set([
  "Function",
  "Proxy",
  "Reflect",
  "WebAssembly",
  "eval",
  "global",
  "globalThis",
  "process",
  "self",
  "window",
]);

function moduleViolation(
  sourcePath: string,
  specifier: string,
): NetworkCapabilityViolation | undefined {
  const normalized = specifier.startsWith("node:")
    ? specifier.slice("node:".length)
    : specifier;
  const root = normalized.split("/")[0];
  if (root !== undefined && FORBIDDEN_
```

## Processing notes
- encoding=utf-8-sig
