---
source: "src/authorization.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:06:17"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# authorization.ts

- Source file: [[src/authorization.ts|authorization.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 5.73 KB
- Modified: 2026-08-22T10:46:21

## Summary
- TS sample: 195 lines, 5867 chars.
- Opening: import {
- Keywords: input, string, policy, AuthorizationError, const, claims, throw, export, knownCriticalExtensions, combination

## Related files
- [[src/certification.ts.core|certification.ts]] - same folder
- [[src/certification.ts.core|certification.ts.core.md]] - same folder
- [[src/projection.ts.core|projection.ts]] - same folder
- [[src/operators.ts.core|operators.ts.core.md]] - same folder
- [[src/audit.ts.core|audit.ts.core.md]] - same folder
- [[src/projection.ts.core|projection.ts.core.md]] - same folder
- [[src/artifacts.ts.core|artifacts.ts]] - same folder
- [[src/operators.ts.core|operators.ts]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import {
  combinationHash,
  verifyCombinationCertificate,
  type CertificationCombination,
  type CombinationCertificate,
} from "./certification.js";
import {
  policyHash,
  validatePolicyPack,
  verifyPolicySignatures,
  type PolicyPack,
  type PolicyTrustRoot,
} from "./policy.js";
import type { RiskLevel } from "./protocol.js";

export type AuthorizationErrorCode =
  | "INVALID_AUTHORIZATION"
  | "INVALID_CERTIFICATE"
  | "INVALID_COMBINATION"
  | "INVALID_POLICY";

export class AuthorizationError extends Error {
  readonly code: AuthorizationErrorCode;

  constructor(code: AuthorizationErrorCode, message: string) {
    super(message);
    this.name = "AuthorizationError";
    this.code = code;
  }
}

export interface ProjectionAuthorizationInput {
  deploymentId: string;
  policy: PolicyPack;
  knownCriticalExtensions: string[];
  policyTrustRoots: PolicyTrustRoot[];
  policySignatureThreshold: number;
  combination: CertificationCombination;
  certificate: CombinationCertificate;
  certificateTrustRoots: PolicyTrustRoot[];
  certificateSignatureThreshold: number;
}

export interface ProjectionAuthorizationClaims {
  deploymentId: string;
  policyHash: string;
  combination
```

## Processing notes
- encoding=utf-8-sig
