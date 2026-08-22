---
source: "src/receipts.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# receipts.ts

- Source file: [[src/receipts.ts|receipts.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 10.44 KB
- Modified: 2026-08-22T10:38:29

## Summary
- TS sample: 390 lines, 10687 chars.
- Opening: import { canonicalDigest } from "./canonical.js";
- Keywords: string, input, segment, export, const, ReceiptError, core, throw, receipt, receiptId

## Related files
- [[src/receipts.ts.core|receipts.ts.core.md]] - same folder
- [[src/projection.ts.core|projection.ts.core.md]] - same folder
- [[src/artifacts.ts.core|artifacts.ts]] - same folder
- [[src/projection.ts.core|projection.ts]] - same folder
- [[src/protocol.ts.core|protocol.ts.core.md]] - same folder
- [[src/certification.ts.core|certification.ts.core.md]] - same folder
- [[src/artifacts.ts.core|artifacts.ts.core.md]] - same folder
- [[src/canonical.ts.core|canonical.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import { canonicalDigest } from "./canonical.js";
import type { JsonValue } from "./protocol.js";

export type ReceiptErrorCode =
  | "CAPABILITY_DENIED"
  | "DUPLICATE_SEGMENT"
  | "INVALID_RECEIPT"
  | "PARALLEL_UNSAFE"
  | "PARTIAL_RESPONSE"
  | "RESOURCE_CONFLICT"
  | "RESPONSE_MISMATCH";

export class ReceiptError extends Error {
  readonly code: ReceiptErrorCode;

  constructor(code: ReceiptErrorCode, message: string) {
    super(message);
    this.name = "ReceiptError";
    this.code = code;
  }
}

export interface DispatchInput {
  dispatchId: string;
  transactionId: string;
  envelopeDigest: string;
  manifestDigest: string;
  safetyCaseDigest: string;
  modelProfileHash: string;
  finalRequest: JsonValue;
}

export interface DispatchReceipt {
  protocolVersion: "1.0";
  receiptId: string;
  dispatchId: string;
  transactionId: string;
  envelopeDigest: string;
  manifestDigest: string;
  safetyCaseDigest: string;
  modelProfileHash: string;
  finalRequestDigest: string;
}

function dispatchCore(input: DispatchInput): Omit<DispatchReceipt, "receiptId"> {
  return {
    protocolVersion: "1.0",
    dispatchId: input.dispatchId,
    transactionId: input.transactionId,
    en
```

## Processing notes
- encoding=utf-8-sig
