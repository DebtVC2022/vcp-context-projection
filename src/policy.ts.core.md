---
source: "src/policy.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T10:22:19"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# policy.ts

- Source file: [[src/policy.ts|policy.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 8.40 KB
- Modified: 2026-08-22T10:17:57

## Summary
- TS sample: 306 lines, 8601 chars.
- Opening: import {
- Keywords: policy, const, string, signature, errors, rootId, push, field, root, PolicyPack

## Related files
- [[src/policy.ts.core|policy.ts.core.md]] - same folder
- [[src/protocol.ts.core|protocol.ts]] - same folder
- [[src/canonical.ts.core|canonical.ts]] - same folder
- [[src/projection.ts.core|projection.ts]] - same folder
- [[src/protocol.ts.core|protocol.ts.core.md]] - same folder
- [[src/canonical.ts.core|canonical.ts.core.md]] - same folder
- [[src/projection.ts.core|projection.ts.core.md]] - same folder
- [[src/solver.ts.core|solver.ts]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import {
  sign as signBytes,
  verify as verifyBytes,
  type KeyObject,
} from "node:crypto";

import { canonicalJson } from "./canonical.js";
import type { RiskLevel } from "./protocol.js";

export interface RequiredSafetyPolicy {
  directiveExactText: boolean;
  sourceReachability: boolean;
  conflictVisibility: boolean;
  artifactRecovery: boolean;
  taintNonEscalation: boolean;
}

export interface PolicySignature {
  rootId: string;
  algorithm: "Ed25519";
  signature: string;
}

export interface PolicyPack {
  schemaVersion: "1.0";
  policyId: string;
  policyVersion: string;
  enabledRiskLevels: RiskLevel[];
  enabledOperators: string[];
  maximumHardBudget: number;
  requiredSafety: RequiredSafetyPolicy;
  criticalExtensions: string[];
  signatures: PolicySignature[];
}

export interface PolicyTrustRoot {
  rootId: string;
  publicKey: KeyObject;
}

export interface PolicyValidation {
  valid: boolean;
  errors: string[];
}

export type SignatureVerification =
  | { valid: true; verifiedRootIds: string[] }
  | { valid: false; verifiedRootIds: string[]; reason: string };

const REQUIRED_SAFETY_FIELDS = [
  "artifactRecovery",
  "conflictVisibility",
  "directiveExactText",
```

## Processing notes
- encoding=utf-8-sig
