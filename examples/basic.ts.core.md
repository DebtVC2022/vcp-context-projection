---
source: "examples/basic.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:06:17"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# basic.ts

- Source file: [[examples/basic.ts|basic.ts]]
- Folder index: [[examples/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 4.94 KB
- Modified: 2026-08-22T10:57:49

## Summary
- TS sample: 187 lines, 5059 chars.
- Opening: import { generateKeyPairSync } from "node:crypto";
- Keywords: const, example, result, directive, policy, certificate, policyHash, provenance, component, canonicalDigest

## Related files
- [[examples/basic.ts.core|basic.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import { generateKeyPairSync } from "node:crypto";

import {
  MemoryArtifactStore,
  ProjectionTransaction,
  authorizationClaims,
  authorizeProjection,
  canonicalDigest,
  evaluateQuality,
  identityChoice,
  issueCombinationCertificate,
  offloadArtifact,
  policyHash,
  signCombinationCertificate,
  signPolicyPack,
  type ContextUnit,
  type PolicyPack,
} from "../src/index.js";

const countTokens = (text: string) => Math.ceil(text.length / 4);
const provenance = (id: string) => [
  { sourceId: "example:" + id, digest: canonicalDigest(id) },
];

const directive: ContextUnit = {
  unitId: "directive",
  kind: "directive",
  authority: "user",
  trust: "trusted",
  provenance: provenance("directive"),
  payload: { text: "Keep this instruction exactly as written." },
  originalText: "Keep this instruction exactly as written.",
  zone: "stable",
};
const logText = "compiler output line\n".repeat(120);
const log: ContextUnit = {
  unitId: "build-log",
  kind: "evidence",
  authority: "evidence",
  trust: "trusted",
  provenance: provenance("build-log"),
  payload: { text: logText },
  zone: "working",
};
const artifacts = new MemoryArtifactStore(
  new TextEncoder().encode("exampl
```

## Processing notes
- encoding=utf-8-sig
