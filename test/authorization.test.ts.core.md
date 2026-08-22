---
source: "test/authorization.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# authorization.test.ts

- Source file: [[test/authorization.test.ts|authorization.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 7.15 KB
- Modified: 2026-08-22T11:22:18

## Summary
- TS sample: 246 lines, 7320 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: input, policy, certificate, test, publicKey, const, combination, error, assert, root

## Related files
- [[test/authorization.test.ts.core|authorization.test.ts.core.md]] - same folder
- [[test/integration.test.ts.core|integration.test.ts]] - same folder
- [[test/certification.test.ts.core|certification.test.ts]] - same folder
- [[test/integration.test.ts.core|integration.test.ts.core.md]] - same folder
- [[test/certification.test.ts.core|certification.test.ts.core.md]] - same folder
- [[test/projection.test.ts.core|projection.test.ts]] - same folder
- [[test/projection.test.ts.core|projection.test.ts.core.md]] - same folder
- [[test/audit.test.ts.core|audit.test.ts]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";

import {
  AuthorizationError,
  authorizeProjection,
  authorizationClaims,
} from "../src/authorization.js";
import {
  issueCombinationCertificate,
  signCombinationCertificate,
  type CertificationCombination,
  type QualityEvaluation,
} from "../src/certification.js";
import {
  policyHash,
  signPolicyPack,
  type PolicyPack,
} from "../src/policy.js";

const quality: QualityEvaluation = {
  status: "certified",
  certified: true,
  sampleCount: 20_000,
  pairedDifference: 0,
  lowerBound: -0.017,
  confidenceDelta: 0.05,
  nonInferiorityMargin: 0.02,
  reason: "Conservative paired lower bound satisfies non-inferiority.",
};

function createInputs(options: {
  criticalExtensions?: string[];
  policyExtensionHandlerVersions?: string[];
  combinationExtensionHandlerVersions?: string[];
} = {}) {
  const policyRoot = generateKeyPairSync("ed25519");
  const certificateRoot = generateKeyPairSync("ed25519");
  const unsignedPolicy: PolicyPack = {
    schemaVersion: "1.0",
    policyId: "test-policy",
    policyVersion: "1.0.0",
    enabledRiskLevels: ["RAW", "R
```

## Processing notes
- encoding=utf-8-sig
