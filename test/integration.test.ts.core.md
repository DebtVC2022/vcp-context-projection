---
source: "test/integration.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# integration.test.ts

- Source file: [[test/integration.test.ts|integration.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 4.82 KB
- Modified: 2026-08-22T11:20:05

## Summary
- TS sample: 170 lines, 4940 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: const, component, assert, directive, conflict, overrides, first, tokenCount, equal, countTokens

## Related files
- [[test/integration.test.ts.core|integration.test.ts.core.md]] - same folder
- [[test/operators.test.ts.core|operators.test.ts]] - same folder
- [[test/authorization.test.ts.core|authorization.test.ts]] - same folder
- [[test/certification.test.ts.core|certification.test.ts]] - same folder
- [[test/projection.test.ts.core|projection.test.ts]] - same folder
- [[test/operators.test.ts.core|operators.test.ts.core.md]] - same folder
- [[test/authorization.test.ts.core|authorization.test.ts.core.md]] - same folder
- [[test/certification.test.ts.core|certification.test.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import assert from "node:assert/strict";
import test from "node:test";

import {
  MemoryArtifactStore,
  ProjectionTransaction,
  authorizationClaims,
  canonicalDigest,
  canonicalJson,
  exactDedupe,
  identityChoice,
  offloadArtifact,
  verifyProjectionBindings,
  type ContextUnit,
  type ProjectionComponent,
} from "../src/index.js";
import { createTestAuthorization } from "./support/authorization.js";

function countTokens(text: string): number {
  return Math.ceil(text.length / 4);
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
    provenance: overrides.provenance ?? [
      { sourceId: "source-" + unitId, digest: canonicalDigest(unitId) },
    ],
    payload: overrides.payload ?? { text: unitId },
    zone: overrides.zone ?? "working",
    ...(overrides.originalText === undefined
      ? {}
      : { originalText: overrides.originalText }),
  };
}

function component(
  componentId: string,
  units: ContextUnit[],
  choices: ProjectionComponent["choices"],
): ProjectionCompone
```

## Processing notes
- encoding=utf-8-sig
