---
source: "src/solver.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T10:22:19"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# solver.ts

- Source file: [[src/solver.ts|solver.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 11.44 KB
- Modified: 2026-08-22T09:46:04

## Summary
- TS sample: 417 lines, 11716 chars.
- Opening: import { canonicalDigest } from "./canonical.js";
- Keywords: const, left, right, choice, string, candidate, component, componentId, tokenCount, candidateId

## Related files
- [[src/solver.ts.core|solver.ts.core.md]] - same folder
- [[src/operators.ts.core|operators.ts]] - same folder
- [[src/state.ts.core|state.ts]] - same folder
- [[src/operators.ts.core|operators.ts.core.md]] - same folder
- [[src/policy.ts.core|policy.ts]] - same folder
- [[src/safety.ts.core|safety.ts]] - same folder
- [[src/state.ts.core|state.ts.core.md]] - same folder
- [[src/adapters.ts.core|adapters.ts]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import { canonicalDigest } from "./canonical.js";
import {
  RISK_RANK,
  type AtomicGroup,
  type CompressionChoice,
  type ProjectionComponent,
  type RiskLevel,
  type TokenBudget,
} from "./protocol.js";

export type SolverErrorCode =
  | "DUPLICATE_ID"
  | "INVALID_BUDGET"
  | "INVALID_COMPONENT"
  | "MISSING_RAW_CHOICE"
  | "UNKNOWN_UNIT";

export class SolverError extends Error {
  readonly code: SolverErrorCode;

  constructor(code: SolverErrorCode, message: string) {
    super(message);
    this.name = "SolverError";
    this.code = code;
  }
}

export interface IndivisibleComponent {
  componentId: string;
  unitIds: string[];
}

export interface SolverOptions {
  excludedCandidateIds?: ReadonlySet<string>;
  maximumRiskByComponent?: Readonly<Record<string, RiskLevel>>;
}

export interface SolvedProjection {
  status: "solved";
  choices: CompressionChoice[];
  tokenCount: number;
  candidateSetDigest: string;
  downgradeTrace: string[];
}

export interface UnavailableProjection {
  status: "unavailable";
  code: "SafeCompactionUnavailable";
  minimumTokenCount: number;
  candidateSetDigest: string;
}

export type SolverResult = SolvedProjection | UnavailableProjection;
```

## Processing notes
- encoding=utf-8-sig
