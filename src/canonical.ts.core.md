---
source: "src/canonical.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# canonical.ts

- Source file: [[src/canonical.ts|canonical.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 2.67 KB
- Modified: 2026-08-22T09:33:45

## Summary
- TS sample: 112 lines, 2739 chars.
- Opening: import { createHash, createHmac } from "node:crypto";
- Keywords: value, string, path, JSON, export, ProtocolError, active, sha256, function, const

## Related files
- [[src/canonical.ts.core|canonical.ts.core.md]] - same folder
- [[src/policy.ts.core|policy.ts]] - same folder
- [[src/certification.ts.core|certification.ts]] - same folder
- [[src/policy.ts.core|policy.ts.core.md]] - same folder
- [[src/protocol.ts.core|protocol.ts]] - same folder
- [[src/certification.ts.core|certification.ts.core.md]] - same folder
- [[src/projection.ts.core|projection.ts]] - same folder
- [[src/protocol.ts.core|protocol.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import { createHash, createHmac } from "node:crypto";

export type ProtocolErrorCode =
  | "CYCLIC_JSON_VALUE"
  | "NON_FINITE_NUMBER"
  | "UNSUPPORTED_JSON_OBJECT"
  | "UNSUPPORTED_JSON_VALUE";

export class ProtocolError extends Error {
  readonly code: ProtocolErrorCode;
  readonly path: string;

  constructor(code: ProtocolErrorCode, path: string, message: string) {
    super(message);
    this.name = "ProtocolError";
    this.code = code;
    this.path = path;
  }
}

function encodeCanonical(
  value: unknown,
  path: string,
  active: WeakSet<object>,
): string {
  if (value === null) {
    return "null";
  }

  if (typeof value === "string" || typeof value === "boolean") {
    return JSON.stringify(value);
  }

  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new ProtocolError(
        "NON_FINITE_NUMBER",
        path,
        "Canonical JSON only accepts finite numbers.",
      );
    }
    return JSON.stringify(Object.is(value, -0) ? 0 : value);
  }

  if (typeof value !== "object") {
    throw new ProtocolError(
      "UNSUPPORTED_JSON_VALUE",
      path,
      "Canonical JSON does not accept this value type.",
    );
  }

  if (active.ha
```

## Processing notes
- encoding=utf-8-sig
