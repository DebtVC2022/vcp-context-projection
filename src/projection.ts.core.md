---
source: "src/projection.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T10:22:19"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# projection.ts

- Source file: [[src/projection.ts|projection.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 16.31 KB
- Modified: 2026-08-22T10:16:05

## Summary
- TS sample: 540 lines, 16703 chars.
- Opening: import type { ArtifactStore } from "./artifacts.js";
- Keywords: input, choice, const, unit, string, choices, outputUnits, solved, unitId, function

## Related files
- [[src/projection.ts.core|projection.ts.core.md]] - same folder
- [[src/protocol.ts.core|protocol.ts]] - same folder
- [[src/certification.ts.core|certification.ts]] - same folder
- [[src/protocol.ts.core|protocol.ts.core.md]] - same folder
- [[src/certification.ts.core|certification.ts.core.md]] - same folder
- [[src/policy.ts.core|policy.ts.core.md]] - same folder
- [[src/receipts.ts.core|receipts.ts]] - same folder
- [[src/receipts.ts.core|receipts.ts.core.md]] - same folder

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
  CommittedProjection,
  CompactionManifest,
  CompressionChoice,
  ContextEnvelope,
  ContextUnit,
  DependencyEdge,
  ObligationVerdict,
  PreservationObligation,
  ProjectionComponent,
  ProjectionResult,
  ProjectionSafetyCase,
  RiskLevel,
  TokenAccounting,
  TokenBudget,
} from "./protocol.js";
import {
  type AcceptanceEvidence,
  allMandatoryObligationsPass,
  compileObligations,
  verifyObligations,
} from "./safety.js";
import { solveProjection } from "./solver.js";

export interface ProjectionInput {
  transactionId: string;
  snapshotHash: string;
  policyHash: string;
  combinationHash: string;
  units: ContextUnit[];
  components: ProjectionComponent[];
  atomicGroups: AtomicGroup[];
  dependencies: DependencyEdge[];
  tokenBudget: TokenBudget;
  inputTokens: number;
  executionTokens: number;
  artifactStore?: ArtifactStore;
  artifactRefs?: Readonly<Record<string, ArtifactRef>>;
  knownCriticalExtensions: string[];
  acceptanceEvidence?: Record<string, AcceptanceEvidence[]>;
}

export type ProjectionErrorCode =
  | "DUPL
```

## Processing notes
- encoding=utf-8-sig
