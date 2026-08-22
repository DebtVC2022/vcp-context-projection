---
source: "test/schema.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# schema.test.ts

- Source file: [[test/schema.test.ts|schema.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 3.95 KB
- Modified: 2026-08-22T11:20:05

## Summary
- TS sample: 154 lines, 4041 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: digest, const, safetyCase, validate, assert, manifest, equal, test, envelope, node

## Related files
- [[test/schema.test.ts.core|schema.test.ts.core.md]] - same folder
- [[test/state.test.ts.core|state.test.ts]] - same folder
- [[test/safety.test.ts.core|safety.test.ts]] - same folder
- [[test/solver.test.ts.core|solver.test.ts]] - same folder
- [[test/state.test.ts.core|state.test.ts.core.md]] - same folder
- [[test/safety.test.ts.core|safety.test.ts.core.md]] - same folder
- [[test/solver.test.ts.core|solver.test.ts.core.md]] - same folder
- [[test/audit.test.ts.core|audit.test.ts]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import test from "node:test";

import { Ajv2020 } from "ajv/dist/2020.js";

const digest = "sha256:" + "a".repeat(64);

async function validator() {
  const schema = JSON.parse(
    await readFile(
      resolve("schemas/vcp-protocol.schema.json"),
      "utf8",
    ),
  ) as object;
  return new Ajv2020({ allErrors: true, strict: true }).compile(schema);
}

function artifacts() {
  const tokenAccounting = {
    hardBudget: 100,
    inputTokens: 200,
    outputTokens: 50,
    executionTokens: 5,
  };
  const envelope = {
    protocolVersion: "1.0",
    transactionId: "tx-1",
    snapshotHash: digest,
    policyHash: digest,
    combinationHash: digest,
    stable: [],
    working: [],
    unresolvedConflictIds: [],
    artifactRefs: [],
    tokenAccounting,
    manifestDigest: digest,
    safetyCaseDigest: digest,
    criticalExtensions: [],
  };
  const manifest = {
    protocolVersion: "1.0",
    transactionId: "tx-1",
    snapshotHash: digest,
    policyHash: digest,
    combinationHash: digest,
    inputDigest: digest,
    candidateSetDigest: digest,
    tr
```

## Processing notes
- encoding=utf-8-sig
