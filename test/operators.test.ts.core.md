---
source: "test/operators.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T10:22:19"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# operators.test.ts

- Source file: [[test/operators.test.ts|operators.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 3.96 KB
- Modified: 2026-08-22T09:37:52

## Summary
- TS sample: 135 lines, 4042 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: const, assert, directive, choice, textUnit, error, test, equal, source, tokenCount

## Related files
- [[test/operators.test.ts.core|operators.test.ts.core.md]] - same folder
- [[test/integration.test.ts.core|integration.test.ts]] - same folder
- [[test/networkless.test.ts.core|networkless.test.ts]] - same folder
- [[test/adapters.test.ts.core|adapters.test.ts]] - same folder
- [[test/artifacts.test.ts.core|artifacts.test.ts]] - same folder
- [[test/solver.test.ts.core|solver.test.ts]] - same folder
- [[test/certification.test.ts.core|certification.test.ts]] - same folder
- [[test/integration.test.ts.core|integration.test.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import assert from "node:assert/strict";
import test from "node:test";

import { MemoryArtifactStore } from "../src/artifacts.js";
import {
  BUILT_IN_OPERATOR_IDS,
  OperatorError,
  exactDedupe,
  extractSpan,
  offloadArtifact,
} from "../src/operators.js";
import type { ContextUnit } from "../src/protocol.js";

const encoder = new TextEncoder();
const tokenCount = (text: string) => encoder.encode(text).byteLength;

function textUnit(
  unitId: string,
  text: string,
  kind: ContextUnit["kind"] = "evidence",
): ContextUnit {
  return {
    unitId,
    kind,
    authority: kind === "directive" ? "user" : "evidence",
    trust: "trusted",
    provenance: [{ sourceId: unitId, digest: "sha256:" + "a".repeat(64) }],
    payload: { text },
    zone: kind === "directive" ? "stable" : "working",
    ...(kind === "directive" ? { originalText: text } : {}),
  };
}

test("R0 exact dedupe removes duplicate evidence but never directives", () => {
  const evidenceA = textUnit("evidence-a", "same");
  const evidenceB = textUnit("evidence-b", "same");
  const directiveA = textUnit("directive-a", "Never upload.", "directive");
  const directiveB = textUnit("directive-b", "Never upload.", "direc
```

## Processing notes
- encoding=utf-8-sig
