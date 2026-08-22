---
source: "src/certification.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:06:17"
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
- Size: 15.80 KB
- Modified: 2026-08-22T10:43:24

## Summary
- TS sample: 557 lines, 16177 chars.
- Opening: import {
- Keywords: string, certificate, length, const, input, export, combination, number, options, certified

## Related files
- [[src/certification.ts.core|certification.ts.core.md]] - same folder
- [[src/artifacts.ts.core|artifacts.ts]] - same folder
- [[src/authorization.ts.core|authorization.ts]] - same folder
- [[src/artifacts.ts.core|artifacts.ts.core.md]] - same folder
- [[src/operators.ts.core|operators.ts]] - same folder
- [[src/projection.ts.core|projection.ts]] - same folder
- [[src/canonical.ts.core|canonical.ts.core.md]] - same folder
- [[src/operators.ts.core|operators.ts.core.md]] - same folder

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

import { canonicalDigest, canonicalJson } from "./canonical.js";
import type {
  PolicyTrustRoot,
  SignatureVerification,
} from "./policy.js";

export interface CertificationCombination {
  sdkVersion: string;
  hostVersion: string;
  policyHash: string;
  operatorVersions: string[];
  modelProfiles: string[];
  adapterVersions: string[];
  tokenizerVersions: string[];
  toolProtocolVersions: string[];
}

export interface CertificateSignature {
  rootId: string;
  algorithm: "Ed25519";
  signature: string;
}

export interface CombinationCertificate {
  schemaVersion: "1.0";
  certificateId: string;
  deploymentId: string;
  combinationHash: string;
  policyHash: string;
  qualityEvidenceDigest: string;
  qualityStatus: "certified";
  signatures: CertificateSignature[];
}

export interface CombinationCertificateInput {
  certificateId: string;
  deploymentId: string;
  combination: CertificationCombination;
  quality: QualityEvaluation;
  qualityEvidenceDigest: string;
}

export interface CombinationCertificateExpectation {
  deploymentId: string;
  combinationHash: string;
}

export in
```

## Processing notes
- encoding=utf-8-sig
