---
source: "src/audit.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# audit.ts

- Source file: [[src/audit.ts|audit.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 5.49 KB
- Modified: 2026-08-22T09:56:42

## Summary
- TS sample: 211 lines, 5624 chars.
- Opening: import { appendFile, mkdir, readFile } from "node:fs/promises";
- Keywords: length, record, records, AuditRecord, string, previousHash, headHash, Promise, error, await

## Related files
- [[src/audit.ts.core|audit.ts.core.md]] - same folder
- [[src/adapters.ts.core|adapters.ts]] - same folder
- [[src/authorization.ts.core|authorization.ts]] - same folder
- [[src/artifacts.ts.core|artifacts.ts]] - same folder
- [[src/adapters.ts.core|adapters.ts.core.md]] - same folder
- [[src/authorization.ts.core|authorization.ts.core.md]] - same folder
- [[src/state.ts.core|state.ts]] - same folder
- [[src/artifacts.ts.core|artifacts.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import { appendFile, mkdir, readFile } from "node:fs/promises";
import { dirname } from "node:path";

import { canonicalDigest, canonicalJson } from "./canonical.js";
import type { JsonValue } from "./protocol.js";

export interface AuditEvent {
  eventId: string;
  eventType: string;
  occurredAt: string;
  payload: JsonValue;
}

export interface AuditRecord {
  sequence: number;
  previousHash: string;
  event: AuditEvent;
  recordHash: string;
}

export interface AuditCheckpoint {
  length: number;
  headHash: string;
}

export type AuditVerification =
  | { valid: true; length: number; headHash: string }
  | { valid: false; length: number; headHash: string; reason: string };

export interface AuditBacking {
  readAll(): Promise<AuditRecord[]>;
  append(record: AuditRecord): Promise<void>;
}

const GENESIS_HASH = canonicalDigest("vcp-audit-genesis-v1");

function cloneRecords(records: AuditRecord[]): AuditRecord[] {
  return JSON.parse(canonicalJson(records)) as AuditRecord[];
}

function recordHash(
  sequence: number,
  previousHash: string,
  event: AuditEvent,
): string {
  return canonicalDigest({ event, previousHash, sequence });
}

export class MemoryAuditBacking implemen
```

## Processing notes
- encoding=utf-8-sig
