---
source: "test/policy.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# policy.test.ts

- Source file: [[test/policy.test.ts|policy.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 5.68 KB
- Modified: 2026-08-22T11:20:05

## Summary
- TS sample: 202 lines, 5816 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: policy, assert, const, equal, root, valid, publicKey, result, test, validatePolicyPack

## Related files
- [[test/policy.test.ts.core|policy.test.ts.core.md]] - same folder
- [[test/canonical.test.ts.core|canonical.test.ts]] - same folder
- [[test/solver.test.ts.core|solver.test.ts]] - same folder
- [[test/projection.test.ts.core|projection.test.ts]] - same folder
- [[test/canonical.test.ts.core|canonical.test.ts.core.md]] - same folder
- [[test/solver.test.ts.core|solver.test.ts.core.md]] - same folder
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
  signPolicyPack,
  validatePolicyPack,
  verifyPolicySignatures,
  type PolicyPack,
} from "../src/policy.js";

function unsignedPolicy(): PolicyPack {
  return {
    schemaVersion: "1.0",
    policyId: "commercial-default",
    policyVersion: "1.0.0",
    enabledRiskLevels: ["RAW", "R0", "R1", "R2"],
    enabledOperators: [
      "vcp.raw.identity",
      "vcp.r0.exact-dedupe",
      "vcp.r1.artifact-offload",
      "vcp.r2.extract-span",
    ],
    enabledOperatorVersions: [
      "vcp.raw.identity@1.0.0",
      "vcp.r0.exact-dedupe@1.0.0",
      "vcp.r1.artifact-offload@1.0.0",
      "vcp.r2.extract-span@1.0.0",
    ],
    maximumHardBudget: 200_000,
    requiredSafety: {
      directiveExactText: true,
      sourceReachability: true,
      conflictVisibility: true,
      artifactRecovery: true,
      taintNonEscalation: true,
    },
    criticalExtensions: [],
    criticalExtensionHandlerVersions: [],
    signatures: [],
  };
}

test("a PolicyPack requires the configured number of trusted Ed25519 roots", () => {
  const rootA = generateKeyPairSync
```

## Processing notes
- encoding=utf-8-sig
