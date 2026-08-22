---
source: "src/state.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T10:22:19"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# state.ts

- Source file: [[src/state.ts|state.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 13.14 KB
- Modified: 2026-08-22T10:19:30

## Summary
- TS sample: 477 lines, 13457 chars.
- Opening: import { DatabaseSync } from "node:sqlite";
- Keywords: mutation, version, mutations, const, string, eventId, current, snapshot, artifactRef, undefined

## Related files
- [[src/state.ts.core|state.ts.core.md]] - same folder
- [[src/adapters.ts.core|adapters.ts]] - same folder
- [[src/safety.ts.core|safety.ts.core.md]] - same folder
- [[src/safety.ts.core|safety.ts]] - same folder
- [[src/solver.ts.core|solver.ts]] - same folder
- [[src/certification.ts.core|certification.ts]] - same folder
- [[src/solver.ts.core|solver.ts.core.md]] - same folder
- [[src/certification.ts.core|certification.ts.core.md]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
import { DatabaseSync } from "node:sqlite";

import type { ArtifactStore } from "./artifacts.js";
import { canonicalDigest, canonicalJson } from "./canonical.js";
import type {
  ArtifactRef,
  JsonValue,
  SourceRef,
} from "./protocol.js";

export interface FactRecord {
  key: string;
  value: JsonValue;
  sourceRefs: SourceRef[];
  lastEventId: string;
  lastUpdatedVersion: number;
  artifactRef?: ArtifactRef;
}

export interface StateSnapshot {
  version: number;
  facts: Record<string, FactRecord>;
  appliedEventIds: string[];
}

export interface FactMutation {
  eventId: string;
  key: string;
  value: JsonValue;
  sourceRefs: SourceRef[];
  baseVersion: number;
  artifactRef?: ArtifactRef;
}

export interface StateConflictDetail {
  key: string;
  current: FactRecord | null;
  proposed: {
    eventId: string;
    value: JsonValue;
    sourceRefs: SourceRef[];
    artifactRef?: ArtifactRef;
  };
}

export interface StoreCommitSuccess {
  committed: true;
  snapshot: StateSnapshot;
}

export interface StoreCommitConflict {
  committed: false;
  currentVersion: number;
}

export type StoreCommitResult = StoreCommitSuccess | StoreCommitConflict;

export interface StateStore {
```

## Processing notes
- encoding=utf-8-sig
