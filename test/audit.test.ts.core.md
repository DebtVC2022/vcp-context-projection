---
source: "test/audit.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:06:17"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# audit.test.ts

- Source file: [[test/audit.test.ts|audit.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 2.33 KB
- Modified: 2026-08-22T09:55:55

## Summary
- TS sample: 71 lines, 2387 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: audit, checkpoint, await, event, const, assert, append, backing, node, test

## Related files
- [[test/audit.test.ts.core|audit.test.ts.core.md]] - same folder
- [[test/adapters.test.ts.core|adapters.test.ts]] - same folder
- [[test/state.test.ts.core|state.test.ts]] - same folder
- [[test/artifacts.test.ts.core|artifacts.test.ts]] - same folder
- [[test/safety.test.ts.core|safety.test.ts]] - same folder
- [[test/authorization.test.ts.core|authorization.test.ts]] - same folder
- [[test/adapters.test.ts.core|adapters.test.ts.core.md]] - same folder
- [[test/state.test.ts.core|state.test.ts.core.md]] - same folder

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

import {
  FileAuditBacking,
  HashChainAuditStore,
  MemoryAuditBacking,
} from "../src/audit.js";

function event(eventId: string) {
  return {
    eventId,
    eventType: "projection",
    occurredAt: "2026-08-22T00:00:00.000Z",
    payload: { transactionId: eventId },
  };
}

test("append creates a verifiable local hash chain and checkpoint", async () => {
  const audit = new HashChainAuditStore(new MemoryAuditBacking());
  await audit.append(event("event-1"));
  await audit.append(event("event-2"));
  const checkpoint = await audit.checkpoint();

  assert.equal(checkpoint.length, 2);
  assert.match(checkpoint.headHash, /^sha256:[a-f0-9]{64}$/);
  assert.deepEqual(await audit.verifyChain(checkpoint), {
    valid: true,
    length: 2,
    headHash: checkpoint.headHash,
  });
});

test("mutation, deletion, and reordering fail against a trusted checkpoint", async () => {
  const backing = new MemoryAuditBacking();
  const audit = new HashChainAuditStore(backing);
  await audit.append(event("event
```

## Processing notes
- encoding=utf-8-sig
