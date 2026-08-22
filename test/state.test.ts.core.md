---
source: "test/state.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T10:22:19"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# state.test.ts

- Source file: [[test/state.test.ts|state.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 5.09 KB
- Modified: 2026-08-22T10:19:02

## Summary
- TS sample: 162 lines, 5209 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: assert, event, equal, const, await, store, stale, branch, snapshot, commit

## Related files
- [[test/state.test.ts.core|state.test.ts.core.md]] - same folder
- [[test/adapters.test.ts.core|adapters.test.ts]] - same folder
- [[test/safety.test.ts.core|safety.test.ts]] - same folder
- [[test/solver.test.ts.core|solver.test.ts]] - same folder
- [[test/adapters.test.ts.core|adapters.test.ts.core.md]] - same folder
- [[test/integration.test.ts.core|integration.test.ts]] - same folder
- [[test/safety.test.ts.core|safety.test.ts.core.md]] - same folder
- [[test/solver.test.ts.core|solver.test.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { MemoryArtifactStore } from "../src/artifacts.js";
import { canonicalDigest } from "../src/canonical.js";
import {
  MemoryStateStore,
  SqliteStateStore,
  StateCoordinator,
  type FactMutation,
  type StateStore,
} from "../src/state.js";

function mutation(
  eventId: string,
  key: string,
  value: string,
  baseVersion: number,
): FactMutation {
  return {
    eventId,
    key,
    value,
    baseVersion,
    sourceRefs: [
      {
        sourceId: "event-source-" + eventId,
        digest: canonicalDigest(eventId),
      },
    ],
  };
}

async function commit(
  store: StateStore,
  ...mutations: FactMutation[]
) {
  return new StateCoordinator(store).commit(mutations);
}

test("current-version writes create immutable versioned snapshots", async () => {
  const store = new MemoryStateStore();
  const result = await commit(store, mutation("event-1", "branch", "main", 0));

  assert.equal(result.status, "committed");
  assert.equal(result.snapshot.version, 1);
  assert.equal(result.sn
```

## Processing notes
- encoding=utf-8-sig
