---
source: "src/policy.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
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
- Size: 13.77 KB
- Modified: 2026-08-22T11:21:37

## Summary
- TS sample: 454 lines, 14103 chars.
- Opening: import {
- Keywords: const, errors, string, push, policy, signature, checkedPolicy, rootId, field, binding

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

import { canonicalJson, sha256 } from "./canonical.js";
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
  enabledOperatorVersions: string[];
  maximumHardBudget: number;
  requiredSafety: RequiredSafetyPolicy;
  criticalExtensions: string[];
  criticalExtensionHandlerVersions: string[];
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

const REQUIRE
```

## Processing notes
- encoding=utf-8-sig
