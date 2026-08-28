---
source: "test/networkless.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-26T16:09:16"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# networkless.test.ts

- Source file: [[test/networkless.test.ts|networkless.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 5.85 KB
- Modified: 2026-08-26T16:26:10

## Summary
- Verifies that the release gate covers `src`, `examples`, and `benchmarks`.
- Preserves adversarial network, runtime-discovery and parser checks while allowing the audited CLI entrypoint pattern.
- Proves that dependencies, optional/peer dependencies and bundled-dependency aliases all fail the zero-runtime-dependency boundary.

## Related files
- [[test/networkless.test.ts.core|networkless.test.ts.core.md]] - same folder
- [[test/operators.test.ts.core|operators.test.ts]] - same folder
- [[test/operators.test.ts.core|operators.test.ts.core.md]] - same folder
- [[test/integration.test.ts.core|integration.test.ts]] - same folder
- [[test/adapters.test.ts.core|adapters.test.ts]] - same folder
- [[test/receipts.test.ts.core|receipts.test.ts]] - same folder
- [[test/canonical.test.ts.core|canonical.test.ts]] - same folder
- [[test/integration.test.ts.core|integration.test.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import assert from "node:assert/strict";
import test from "node:test";

import {
  RELEASE_EXECUTABLE_ROOTS,
  scanNetworkCapabilities,
  type ScannableSource,
} from "../scripts/networkless-scanner.ts";

test("release gate covers every shipped executable source root", () => {
  assert.deepEqual(RELEASE_EXECUTABLE_ROOTS, [
    "src",
    "examples",
    "benchmarks",
  ]);
});

test("scanner accepts local-only Node capabilities and ignores comments or strings", () => {
  const files: ScannableSource[] = [
    {
      path: "src/local.ts",
      content: `
        import { createHash } from "node:crypto";
        import { readFile } from "node:fs/promises";
        // fetch("https://example.invalid") is intentionally forbidden.
        const documentation = "new WebSocket('wss://example.invalid')";
        export const digest = createHash("sha256");
      `,
    },
  ];

  assert.deepEqual(scanNetworkCapabilities(files, { devDependencies: {} }), []);
});

test("scanner rejects network modules and ambient network APIs", () => {
  const cases = [
    `import { request } from "node:http";`,
    `import https from "node:https";`,
    `const net = require("node:net");`,
    `await import("node:tls");`,
    `fetch("https://example.invalid");`,
    `new WebSocket("wss://example.invalid");`,
    `new EventSource("https://example.invalid/events");`,
  ];

  for (const [index, content] of cas
```

## Processing notes
- encoding=utf-8-sig
