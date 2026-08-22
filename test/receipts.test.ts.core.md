---
source: "test/receipts.test.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:06:17"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# receipts.test.ts

- Source file: [[test/receipts.test.ts|receipts.test.ts]]
- Folder index: [[test/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 6.73 KB
- Modified: 2026-08-22T10:38:46

## Summary
- TS sample: 247 lines, 6887 chars.
- Opening: import assert from "node:assert/strict";
- Keywords: error, assert, complete, response, segment, permit, const, Write, canonicalDigest, repo

## Related files
- [[test/receipts.test.ts.core|receipts.test.ts.core.md]] - same folder
- [[test/artifacts.test.ts.core|artifacts.test.ts]] - same folder
- [[test/projection.test.ts.core|projection.test.ts]] - same folder
- [[test/artifacts.test.ts.core|artifacts.test.ts.core.md]] - same folder
- [[test/adapters.test.ts.core|adapters.test.ts]] - same folder
- [[test/audit.test.ts.core|audit.test.ts]] - same folder
- [[test/projection.test.ts.core|projection.test.ts.core.md]] - same folder
- [[test/operators.test.ts.core|operators.test.ts]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import assert from "node:assert/strict";
import test from "node:test";

import { canonicalDigest } from "../src/canonical.js";
import {
  assertActionableResponse,
  assertParallelPermits,
  createActionPermit,
  createDispatchReceipt,
  createResponseReceipt,
  ReceiptError,
  retryDisposition,
  verifyDispatchReceipt,
} from "../src/receipts.js";

function dispatch() {
  return createDispatchReceipt({
    dispatchId: "dispatch-1",
    transactionId: "tx-1",
    envelopeDigest: canonicalDigest("envelope"),
    manifestDigest: canonicalDigest("manifest"),
    safetyCaseDigest: canonicalDigest("safety"),
    modelProfileHash: canonicalDigest("planner:model-a@2026-08"),
    finalRequest: {
      messages: [{ role: "user", content: "Implement the validated change." }],
      tools: ["write_file"],
    },
  });
}

test("dispatch receipt binds the exact final request and model profile", () => {
  const receipt = dispatch();
  const request = {
    messages: [{ role: "user", content: "Implement the validated change." }],
    tools: ["write_file"],
  };

  assert.equal(
    verifyDispatchReceipt(
      receipt,
      request,
      canonicalDigest("planner:model-a@2026-08"),
    ),
    tr
```

## Processing notes
- encoding=utf-8-sig
