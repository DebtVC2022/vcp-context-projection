---
source: "test/adapters.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# adapters.test.ts

- Source file: [[test/adapters.test.ts|adapters.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 1.63 KB
- Modified: 2026-08-22T10:07:38

## Summary
- TS sample: 59 lines, 1670 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: assert, ingested, test, candidateId, retrieval, contextUnits, hint, authority, evidence, equal

## Related files
- [[test/adapters.test.ts.core|adapters.test.ts.core.md]] - same folder
- [[test/audit.test.ts.core|audit.test.ts]] - same folder
- [[test/state.test.ts.core|state.test.ts]] - same folder
- [[test/artifacts.test.ts.core|artifacts.test.ts]] - same folder
- [[test/operators.test.ts.core|operators.test.ts]] - same folder
- [[test/audit.test.ts.core|audit.test.ts.core.md]] - same folder
- [[test/state.test.ts.core|state.test.ts.core.md]] - same folder
- [[test/artifacts.test.ts.core|artifacts.test.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import assert from "node:assert/strict";
import test from "node:test";

import {
  BUILT_IN_RETRIEVAL_ADAPTERS,
  ingestRetrievalCandidates,
  type RetrievalCandidate,
} from "../src/adapters.js";
import { canonicalDigest } from "../src/canonical.js";

function candidate(
  candidateId: string,
  authority: RetrievalCandidate["authority"],
): RetrievalCandidate {
  return {
    candidateId,
    authority,
    payload: { text: candidateId },
    provenance: [
      { sourceId: "retrieval-source", digest: canonicalDigest(candidateId) },
    ],
  };
}

test("retrieval evidence re-enters context as untrusted working material", () => {
  const ingested = ingestRetrievalCandidates(
    "query-1",
    [candidate("evidence-1", "evidence")],
  );

  assert.equal(ingested.contextUnits.length, 1);
  assert.equal(ingested.contextUnits[0]?.trust, "untrusted");
  assert.equal(ingested.contextUnits[0]?.authority, "evidence");
  assert.equal(ingested.contextUnits[0]?.zone, "working");
  assert.deepEqual(ingested.inferenceHints, []);
});

test("unsupported inference is a retrieval hint and never a main-context unit", () => {
  const ingested = ingestRetrievalCandidates(
    "query-1",
    [candidat
```

## Processing notes
- encoding=utf-8-sig
