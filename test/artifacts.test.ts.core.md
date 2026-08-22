---
source: "test/artifacts.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# artifacts.test.ts

- Source file: [[test/artifacts.test.ts|artifacts.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 4.32 KB
- Modified: 2026-08-22T10:16:47

## Summary
- TS sample: 136 lines, 4423 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: const, await, store, encoder, encode, assert, mediaType, text, plain, MemoryArtifactStore

## Related files
- [[test/artifacts.test.ts.core|artifacts.test.ts.core.md]] - same folder
- [[test/certification.test.ts.core|certification.test.ts]] - same folder
- [[test/receipts.test.ts.core|receipts.test.ts]] - same folder
- [[test/certification.test.ts.core|certification.test.ts.core.md]] - same folder
- [[test/receipts.test.ts.core|receipts.test.ts.core.md]] - same folder
- [[test/adapters.test.ts.core|adapters.test.ts]] - same folder
- [[test/audit.test.ts.core|audit.test.ts]] - same folder
- [[test/state.test.ts.core|state.test.ts]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  ArtifactError,
  LocalCasArtifactStore,
  MemoryArtifactStore,
  type MemoryArtifactBacking,
} from "../src/artifacts.js";

const encoder = new TextEncoder();

test("MemoryArtifactStore round-trips bytes and returns defensive copies", async () => {
  const store = new MemoryArtifactStore(encoder.encode("deployment-key"));
  const input = encoder.encode("critical build log");

  const ref = await store.put(input, {
    mediaType: "text/plain",
    view: "raw",
  });
  input[0] = 0;
  const restored = await store.get(ref);
  restored[1] = 0;

  assert.equal(
    new TextDecoder().decode(await store.get(ref)),
    "critical build log",
  );
  assert.equal((await store.stat(ref)).exists, true);
});

test("Artifact IDs are deployment-keyed while storage digests remain portable", async () => {
  const bytes = encoder.encode("same artifact");
  const first = new MemoryArtifactStore(encoder.encode("deployment-a"));
  const second = new MemoryArtifactStore(encoder.encode("de
```

## Processing notes
- encoding=utf-8-sig
