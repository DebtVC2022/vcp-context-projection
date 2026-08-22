---
source: "test/solver.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:06:17"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# solver.test.ts

- Source file: [[test/solver.test.ts|solver.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 6.34 KB
- Modified: 2026-08-22T10:52:56

## Summary
- TS sample: 255 lines, 6494 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: assert, result, const, equal, component, test, unitIds, solveProjection, componentId, choices

## Related files
- [[test/solver.test.ts.core|solver.test.ts.core.md]] - same folder
- [[test/state.test.ts.core|state.test.ts]] - same folder
- [[test/operators.test.ts.core|operators.test.ts]] - same folder
- [[test/policy.test.ts.core|policy.test.ts]] - same folder
- [[test/safety.test.ts.core|safety.test.ts]] - same folder
- [[test/schema.test.ts.core|schema.test.ts]] - same folder
- [[test/state.test.ts.core|state.test.ts.core.md]] - same folder
- [[test/operators.test.ts.core|operators.test.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import test from "node:test";

import { canonicalDigest } from "../src/canonical.js";
import type {
  CompressionChoice,
  ContextUnit,
  ProjectionComponent,
  RiskLevel,
} from "../src/protocol.js";
import {
  mergeAtomicGroups,
  solveProjection,
  SolverError,
} from "../src/solver.js";

function unit(unitId: string): ContextUnit {
  return {
    unitId,
    kind: "evidence",
    authority: "evidence",
    trust: "trusted",
    provenance: [
      {
        sourceId: "source-" + unitId,
        digest: canonicalDigest("source-" + unitId),
      },
    ],
    payload: { text: unitId },
    zone: "working",
  };
}

function choice(
  componentId: string,
  candidateId: string,
  riskLevel: RiskLevel,
  tokenCount: number,
  utility = 1,
  unitIds = [componentId],
): CompressionChoice {
  const outputUnits = unitIds.map(unit);
  return {
    candidateId,
    componentId,
    sourceUnitIds: [...unitIds].sort(),
    outputUnits,
    riskLevel,
    tokenCount,
    utility,
    proofEvidence: [],
    attestation: {
      operatorId: "test." + riskLevel.toLowerCase(),
      operatorVersion: "1.0.0",
```

## Processing notes
- encoding=utf-8-sig
