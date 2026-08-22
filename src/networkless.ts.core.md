---
source: "src/networkless.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:06:17"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# networkless.ts

- Source file: [[src/networkless.ts|networkless.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 5.79 KB
- Modified: 2026-08-22T10:59:05

## Summary
- TS sample: 234 lines, 5931 chars.
- Opening: export interface ScannableSource {
- Keywords: const, path, current, source, index, output, state, string, capability, violations

## Related files
- [[src/networkless.ts.core|networkless.ts.core.md]] - same folder
- [[src/operators.ts.core|operators.ts.core.md]] - same folder
- [[src/operators.ts.core|operators.ts]] - same folder
- [[src/index.ts.core|index.ts.core.md]] - same folder
- [[src/protocol.ts.core|protocol.ts.core.md]] - same folder
- [[src/receipts.ts.core|receipts.ts.core.md]] - same folder
- [[src/state.ts.core|state.ts.core.md]] - same folder
- [[src/adapters.ts.core|adapters.ts]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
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
        output +=
```

## Processing notes
- encoding=utf-8-sig
