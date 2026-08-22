---
source: "src/networkless.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T10:22:19"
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
- Size: 4.15 KB
- Modified: 2026-08-22T10:03:22

## Summary
- TS sample: 170 lines, 4253 chars.
- Opening: export interface ScannableSource {
- Keywords: current, const, index, output, state, string, path, source, continue, violations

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
  "dgram",
  "dns",
  "http",
  "http2",
  "https",
  "net",
  "tls",
  "undici",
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
        index
```

## Processing notes
- encoding=utf-8-sig
