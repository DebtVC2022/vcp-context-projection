---
source: "test/certification.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# certification.test.ts

- Source file: [[test/certification.test.ts|certification.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 7.63 KB
- Modified: 2026-08-22T11:31:00

## Summary
- TS sample: 294 lines, 7814 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: assert, combination, const, combinationHash, certificate, certified, equal, publicKey, test, root

## Related files
- [[test/certification.test.ts.core|certification.test.ts.core.md]] - same folder
- [[test/integration.test.ts.core|integration.test.ts]] - same folder
- [[test/artifacts.test.ts.core|artifacts.test.ts]] - same folder
- [[test/authorization.test.ts.core|authorization.test.ts]] - same folder
- [[test/integration.test.ts.core|integration.test.ts.core.md]] - same folder
- [[test/artifacts.test.ts.core|artifacts.test.ts.core.md]] - same folder
- [[test/authorization.test.ts.core|authorization.test.ts.core.md]] - same folder
- [[test/operators.test.ts.core|operators.test.ts]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";

import {
  combinationHash,
  evaluateEfficiency,
  evaluateQuality,
  issueCombinationCertificate,
  netTokenSavings,
  publishEfficiencyLevel,
  signCombinationCertificate,
  verifyCombinationCertificate,
} from "../src/certification.js";

const combination = {
  sdkVersion: "0.1.0",
  hostVersion: "host-1.0.0",
  policyHash: "sha256:policy",
  operatorVersions: ["r0@1.0.0", "r1@1.0.0"],
  modelProfiles: ["planner:model-a@2026-08", "validator:model-b@2026-08"],
  adapterVersions: ["artifact:memory@1", "state:sqlite@1"],
  tokenizerVersions: ["model-a-tokenizer@2026-08"],
  toolProtocolVersions: ["host-tools@1.0.0"],
  extensionHandlerVersions: [],
};

test("certification scope changes when any complete-combination binding drifts", () => {
  const baseline = combinationHash(combination);

  assert.notEqual(
    combinationHash({ ...combination, sdkVersion: "0.1.1" }),
    baseline,
  );
  assert.notEqual(
    combinationHash({
      ...combination,
      tokenizerVersions: ["model-a-tokenizer@2026-09"],
    }),
    baseline,
  );
  assert.notEqual(
    combina
```

## Processing notes
- encoding=utf-8-sig
