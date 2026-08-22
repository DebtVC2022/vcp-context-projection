---
source: "src/certification.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T10:22:19"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# certification.ts

- Source file: [[src/certification.ts|certification.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 8.69 KB
- Modified: 2026-08-22T10:18:43

## Summary
- TS sample: 305 lines, 8899 chars.
- Opening: import { canonicalDigest } from "./canonical.js";
- Keywords: number, options, nonInferiorityMargin, confidenceDelta, length, input, string, export, combination, samples

## Related files
- [[src/certification.ts.core|certification.ts.core.md]] - same folder
- [[src/artifacts.ts.core|artifacts.ts]] - same folder
- [[src/artifacts.ts.core|artifacts.ts.core.md]] - same folder
- [[src/operators.ts.core|operators.ts]] - same folder
- [[src/projection.ts.core|projection.ts]] - same folder
- [[src/canonical.ts.core|canonical.ts.core.md]] - same folder
- [[src/operators.ts.core|operators.ts.core.md]] - same folder
- [[src/projection.ts.core|projection.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import { canonicalDigest } from "./canonical.js";

export interface CertificationCombination {
  sdkVersion: string;
  hostVersion: string;
  policyHash: string;
  operatorVersions: string[];
  modelProfiles: string[];
  adapterVersions: string[];
}

export interface QualitySample {
  taskId: string;
  baselineSuccess: boolean;
  projectedSuccess: boolean;
  deterministicReplay: boolean;
  criticalViolation: boolean;
}

export interface QualityOptions {
  confidenceDelta: number;
  nonInferiorityMargin: number;
}

export interface QualityEvaluation {
  status: "certified" | "inconclusive" | "rejected";
  certified: boolean;
  sampleCount: number;
  pairedDifference: number;
  lowerBound: number;
  confidenceDelta: number;
  nonInferiorityMargin: number;
  reason: string;
}

export interface TokenCostInput {
  baselineResultTokens: number;
  projectedResultTokens: number;
  compressionExecutionTokens: number;
  retrievalTokens: number;
  restorationTokens: number;
  verificationTokens: number;
}

export interface NetTokenMeasurement {
  baselineResultTokens: number;
  totalProjectedCostTokens: number;
  netSavedTokens: number;
  netSavingsRatio: number;
}

export interface Efficienc
```

## Processing notes
- encoding=utf-8-sig
