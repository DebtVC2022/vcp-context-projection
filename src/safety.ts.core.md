---
source: "src/safety.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T10:22:19"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# safety.ts

- Source file: [[src/safety.ts|safety.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 13.62 KB
- Modified: 2026-08-22T10:16:05

## Summary
- TS sample: 469 lines, 13949 chars.
- Opening: import type { ArtifactStore } from "./artifacts.js";
- Keywords: const, unit, undefined, item, passed, input, source, obligations, unitId, verdict

## Related files
- [[src/safety.ts.core|safety.ts.core.md]] - same folder
- [[src/state.ts.core|state.ts.core.md]] - same folder
- [[src/state.ts.core|state.ts]] - same folder
- [[src/solver.ts.core|solver.ts.core.md]] - same folder
- [[src/audit.ts.core|audit.ts]] - same folder
- [[src/solver.ts.core|solver.ts]] - same folder
- [[src/adapters.ts.core|adapters.ts.core.md]] - same folder
- [[src/projection.ts.core|projection.ts]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import type { ArtifactStore } from "./artifacts.js";
import { canonicalDigest } from "./canonical.js";
import type {
  ArtifactRef,
  AtomicGroup,
  ContextUnit,
  DependencyEdge,
  ObligationKind,
  ObligationVerdict,
  PreservationObligation,
} from "./protocol.js";

export interface ObligationInput {
  units: ContextUnit[];
  atomicGroups: AtomicGroup[];
  dependencies: DependencyEdge[];
}

export interface VerificationInput {
  obligations: PreservationObligation[];
  sourceUnits: ContextUnit[];
  outputUnits: ContextUnit[];
  atomicGroups: AtomicGroup[];
  dependencies: DependencyEdge[];
  artifactStore?: ArtifactStore;
  artifactRefs: Record<string, ArtifactRef>;
  knownCriticalExtensions: string[];
  tokenCount: number;
  hardBudget: number;
  deterministic: boolean;
  acceptanceEvidence?: Record<string, AcceptanceEvidence[]>;
}

export interface AcceptanceEvidence {
  criterionId: string;
  status: "failed" | "passed";
  validator: "host" | "model";
  sourceRefs: import("./protocol.js").SourceRef[];
}

function obligation(
  obligationId: string,
  kind: ObligationKind,
  subjectIds: string[],
): PreservationObligation {
  return { obligationId, kind, mandatory: true, subje
```

## Processing notes
- encoding=utf-8-sig
