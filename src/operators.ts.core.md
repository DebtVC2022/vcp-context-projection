---
source: "src/operators.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# operators.ts

- Source file: [[src/operators.ts|operators.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 8.47 KB
- Modified: 2026-08-22T11:20:40

## Summary
- TS sample: 338 lines, 8673 chars.
- Opening: import type { ArtifactStore } from "./artifacts.js";
- Keywords: unit, output, const, unitId, proofs, componentId, ContextUnit, string, text, payload

## Related files
- [[src/operators.ts.core|operators.ts.core.md]] - same folder
- [[src/solver.ts.core|solver.ts.core.md]] - same folder
- [[src/adapters.ts.core|adapters.ts.core.md]] - same folder
- [[src/authorization.ts.core|authorization.ts.core.md]] - same folder
- [[src/certification.ts.core|certification.ts.core.md]] - same folder
- [[src/projection.ts.core|projection.ts.core.md]] - same folder
- [[src/adapters.ts.core|adapters.ts]] - same folder
- [[src/authorization.ts.core|authorization.ts]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import type { ArtifactStore } from "./artifacts.js";
import { canonicalDigest, canonicalJson } from "./canonical.js";
import type {
  ArtifactRef,
  CompressionChoice,
  ContextUnit,
  OperatorAttestation,
  ProofEvidence,
  RiskLevel,
} from "./protocol.js";

export const BUILT_IN_OPERATOR_IDS = [
  "vcp.r0.exact-dedupe",
  "vcp.r1.artifact-offload",
  "vcp.r2.extract-span",
] as const;

export type OperatorErrorCode =
  | "INVALID_SOURCE_SPAN"
  | "MISSING_TEXT_PAYLOAD"
  | "UNSAFE_UNIT_KIND";

export class OperatorError extends Error {
  readonly code: OperatorErrorCode;

  constructor(code: OperatorErrorCode, message: string) {
    super(message);
    this.name = "OperatorError";
    this.code = code;
  }
}

export interface CompressionOperator {
  readonly operatorId: string;
  readonly operatorVersion: string;
  readonly riskLevel: RiskLevel;
  readonly deterministic: boolean;
}

type TokenCounter = (text: string) => number;

function unitText(unit: ContextUnit): string {
  if (unit.originalText !== undefined) {
    return unit.originalText;
  }
  if (
    typeof unit.payload === "object" &&
    unit.payload !== null &&
    !Array.isArray(unit.payload) &&
    typeof unit.payl
```

## Processing notes
- encoding=utf-8-sig
