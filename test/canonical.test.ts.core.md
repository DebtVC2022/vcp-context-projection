---
source: "test/canonical.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T10:22:19"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# canonical.test.ts

- Source file: [[test/canonical.test.ts|canonical.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 1.78 KB
- Modified: 2026-08-22T09:31:50

## Summary
- TS sample: 67 lines, 1827 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: assert, error, canonicalJson, test, keyedArtifactId, sha256, ProtocolError, unknown, cyclic, bytes

## Related files
- [[test/canonical.test.ts.core|canonical.test.ts.core.md]] - same folder
- [[test/policy.test.ts.core|policy.test.ts]] - same folder
- [[test/policy.test.ts.core|policy.test.ts.core.md]] - same folder
- [[test/audit.test.ts.core|audit.test.ts]] - same folder
- [[test/certification.test.ts.core|certification.test.ts]] - same folder
- [[test/solver.test.ts.core|solver.test.ts]] - same folder
- [[test/projection.test.ts.core|projection.test.ts]] - same folder
- [[test/audit.test.ts.core|audit.test.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import assert from "node:assert/strict";
import test from "node:test";

import {
  ProtocolError,
  canonicalJson,
  keyedArtifactId,
  sha256,
} from "../src/canonical.js";

test("canonicalJson sorts every object level and preserves array order", () => {
  const actual = canonicalJson({
    z: 1,
    a: { y: true, x: "value" },
    array: [3, null, "two"],
  });

  assert.equal(
    actual,
    '{"a":{"x":"value","y":true},"array":[3,null,"two"],"z":1}',
  );
});

test("canonicalJson rejects values that cannot be replayed as JSON", () => {
  assert.throws(
    () => canonicalJson({ value: undefined }),
    (error: unknown) =>
      error instanceof ProtocolError &&
      error.code === "UNSUPPORTED_JSON_VALUE",
  );
  assert.throws(
    () => canonicalJson(Number.NaN),
    (error: unknown) =>
      error instanceof ProtocolError && error.code === "NON_FINITE_NUMBER",
  );
});

test("canonicalJson rejects cycles instead of silently changing them", () => {
  const cyclic: Record<string, unknown> = {};
  cyclic.self = cyclic;

  assert.throws(
    () => canonicalJson(cyclic),
    (error: unknown) =>
      error instanceof ProtocolError && error.code === "CYCLIC_JSON_VALUE",
  );
});
```

## Processing notes
- encoding=utf-8-sig
