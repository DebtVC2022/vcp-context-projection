---
source: "test/safety.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T10:22:19"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# safety.test.ts

- Source file: [[test/safety.test.ts|safety.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 9.48 KB
- Modified: 2026-08-22T10:15:31

## Summary
- TS sample: 383 lines, 9704 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: const, item, kind, obligations, unitId, atomicGroups, dependencies, overrides, assert, verdicts

## Related files
- [[test/safety.test.ts.core|safety.test.ts.core.md]] - same folder
- [[test/state.test.ts.core|state.test.ts]] - same folder
- [[test/state.test.ts.core|state.test.ts.core.md]] - same folder
- [[test/audit.test.ts.core|audit.test.ts]] - same folder
- [[test/solver.test.ts.core|solver.test.ts]] - same folder
- [[test/audit.test.ts.core|audit.test.ts.core.md]] - same folder
- [[test/solver.test.ts.core|solver.test.ts.core.md]] - same folder
- [[test/policy.test.ts.core|policy.test.ts]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import assert from "node:assert/strict";
import test from "node:test";

import { MemoryArtifactStore } from "../src/artifacts.js";
import {
  allMandatoryObligationsPass,
  compileObligations,
  verifyObligations,
} from "../src/safety.js";
import type {
  AtomicGroup,
  ContextUnit,
  DependencyEdge,
} from "../src/protocol.js";

const encoder = new TextEncoder();

function source(sourceId: string) {
  return { sourceId, digest: "sha256:" + sourceId.padEnd(64, "0").slice(0, 64) };
}

function unit(overrides: Partial<ContextUnit> & Pick<ContextUnit, "unitId">): ContextUnit {
  return {
    unitId: overrides.unitId,
    kind: overrides.kind ?? "evidence",
    authority: overrides.authority ?? "evidence",
    trust: overrides.trust ?? "trusted",
    provenance: overrides.provenance ?? [source("source-" + overrides.unitId)],
    payload: overrides.payload ?? { text: overrides.unitId },
    zone: overrides.zone ?? "working",
    ...(overrides.lifecycle === undefined
      ? {}
      : { lifecycle: overrides.lifecycle }),
    ...(overrides.originalText === undefined
      ? {}
      : { originalText: overrides.originalText }),
    ...(overrides.criticalExtensions === undefined
      ? {
```

## Processing notes
- encoding=utf-8-sig
