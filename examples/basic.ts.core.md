---
source: "examples/basic.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T10:22:19"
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
- Size: 2.48 KB
- Modified: 2026-08-22T10:09:13

## Summary
- TS sample: 97 lines, 2544 chars.
- Opening: import {
- Keywords: const, result, directive, example, canonicalDigest, provenance, component, countTokens, text, unitId

## Related files
- [[examples/basic.ts.core|basic.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import {
  MemoryArtifactStore,
  ProjectionTransaction,
  canonicalDigest,
  identityChoice,
  offloadArtifact,
  type ContextUnit,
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
  new TextEncoder().encode("example-deployment-key"),
);
const directiveRaw = identityChoice(
  "directive-component",
  [directive],
  countTokens,
);
const logRaw = identityChoice("log-component", [log], countTokens);
const logOffload = await offloadArtifact(
```

## Processing notes
- encoding=utf-8-sig
