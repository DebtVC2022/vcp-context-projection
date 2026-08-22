---
source: "test/projection.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# projection.test.ts

- Source file: [[test/projection.test.ts|projection.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 13.73 KB
- Modified: 2026-08-22T10:50:11

## Summary
- TS sample: 510 lines, 14057 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: evidence, const, component, result, assert, equal, directive, choice, invalid, item

## Related files
- [[test/projection.test.ts.core|projection.test.ts.core.md]] - same folder
- [[test/certification.test.ts.core|certification.test.ts]] - same folder
- [[test/integration.test.ts.core|integration.test.ts]] - same folder
- [[test/receipts.test.ts.core|receipts.test.ts]] - same folder
- [[test/certification.test.ts.core|certification.test.ts.core.md]] - same folder
- [[test/policy.test.ts.core|policy.test.ts]] - same folder
- [[test/authorization.test.ts.core|authorization.test.ts]] - same folder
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
  AuthorizationError,
  authorizationClaims,
  type ProjectionAuthorization,
} from "../src/authorization.js";
import { canonicalDigest, canonicalJson } from "../src/canonical.js";
import { offloadArtifact } from "../src/operators.js";
import {
  ProjectionTransaction,
  verifyProjectionBindings,
} from "../src/projection.js";
import type {
  CompressionChoice,
  ContextUnit,
  ProjectionComponent,
  RiskLevel,
} from "../src/protocol.js";
import { createTestAuthorization } from "./support/authorization.js";

function countTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function source(sourceId: string) {
  return { sourceId, digest: canonicalDigest(sourceId) };
}

function unit(
  unitId: string,
  overrides: Partial<ContextUnit> = {},
): ContextUnit {
  return {
    unitId,
    kind: overrides.kind ?? "evidence",
    authority: overrides.authority ?? "evidence",
    trust: overrides.trust ?? "trusted",
    provenance: overrides.provenance ?? [source("source-" + unitId)],
    payload: overrides.payload ?? { text: unitId
```

## Processing notes
- encoding=utf-8-sig
