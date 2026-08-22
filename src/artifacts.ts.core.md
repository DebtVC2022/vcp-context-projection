---
source: "src/artifacts.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:49:12"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# artifacts.ts

- Source file: [[src/artifacts.ts|artifacts.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 8.73 KB
- Modified: 2026-08-22T10:17:10

## Summary
- TS sample: 335 lines, 8940 chars.
- Opening: import {
- Keywords: artifactId, bytes, ArtifactRef, Uint8Array, const, error, string, path, Promise, options

## Related files
- [[src/artifacts.ts.core|artifacts.ts.core.md]] - same folder
- [[src/certification.ts.core|certification.ts.core.md]] - same folder
- [[src/certification.ts.core|certification.ts]] - same folder
- [[src/protocol.ts.core|protocol.ts.core.md]] - same folder
- [[src/audit.ts.core|audit.ts.core.md]] - same folder
- [[src/authorization.ts.core|authorization.ts.core.md]] - same folder
- [[src/canonical.ts.core|canonical.ts.core.md]] - same folder
- [[src/state.ts.core|state.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import {
  link,
  mkdir,
  readFile,
  unlink,
  writeFile,
} from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { randomUUID } from "node:crypto";

import { keyedArtifactId, sha256 } from "./canonical.js";
import type { ArtifactRef, ArtifactStat } from "./protocol.js";

export type ArtifactErrorCode =
  | "ARTIFACT_NOT_FOUND"
  | "INTEGRITY_MISMATCH"
  | "INVALID_ARTIFACT_ID";

export class ArtifactError extends Error {
  readonly code: ArtifactErrorCode;

  constructor(code: ArtifactErrorCode, message: string) {
    super(message);
    this.name = "ArtifactError";
    this.code = code;
  }
}

export interface ArtifactPutOptions {
  mediaType: string;
  view?: ArtifactRef["view"];
  parentArtifactId?: string;
  retentionLease?: string;
  versionLease?: string;
}

export interface ArtifactStore {
  put(bytes: Uint8Array, options: ArtifactPutOptions): Promise<ArtifactRef>;
  get(ref: ArtifactRef): Promise<Uint8Array>;
  stat(ref: ArtifactRef): Promise<ArtifactStat>;
  markReferenced(ref: ArtifactRef, referenced: boolean): Promise<void>;
  listGcCandidates(): Promise<ArtifactRef[]>;
}

export interface MemoryArtifactBacking {
  objects: Map<stri
```

## Processing notes
- encoding=utf-8-sig
