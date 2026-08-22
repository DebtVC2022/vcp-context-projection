---
source: "src/protocol.ts"
core_kind: "code_project_core"
file_type: "ts"
generated: "2026-08-22T11:06:17"
tags:
  - core-file
  - code-project-core
  - ts
---
<!-- CORE_FILE_NOTE_V1 -->
# protocol.ts

- Source file: [[src/protocol.ts|protocol.ts]]
- Folder index: [[src/资料索引|资料索引]]
- Core kind: `code_project_core`
- Size: 5.25 KB
- Modified: 2026-08-22T10:17:10

## Summary
- TS sample: 250 lines, 5381 chars.
- Opening: export type JsonPrimitive = boolean | null | number | string;
- Keywords: string, export, interface, number, type, JsonValue, RiskLevel, SourceRef, ContextUnit, boolean

## Related files
- [[src/protocol.ts.core|protocol.ts.core.md]] - same folder
- [[src/projection.ts.core|projection.ts]] - same folder
- [[src/projection.ts.core|projection.ts.core.md]] - same folder
- [[src/operators.ts.core|operators.ts]] - same folder
- [[src/policy.ts.core|policy.ts]] - same folder
- [[src/operators.ts.core|operators.ts.core.md]] - same folder
- [[src/policy.ts.core|policy.ts.core.md]] - same folder
- [[src/artifacts.ts.core|artifacts.ts]] - same folder

## Graph tags
- #core-file/code-project-core
- #file-type/ts

## Content preview
```text
export type JsonPrimitive = boolean | null | number | string;
export type JsonValue =
  | JsonPrimitive
  | JsonValue[]
  | { [key: string]: JsonValue };

export type Authority =
  | "evidence"
  | "host"
  | "inference"
  | "promoted_repo"
  | "safety"
  | "user";

export type TrustLevel = "mixed" | "trusted" | "untrusted";

export type ContextUnitKind =
  | "artifact_ref"
  | "conflict"
  | "directive"
  | "evidence"
  | "fact"
  | "message"
  | "receipt"
  | "summary"
  | "task";

export type ContextZone = "stable" | "working";

export interface SourceRef {
  sourceId: string;
  digest: string;
  byteStart?: number;
  byteEnd?: number;
  applicability?: JsonValue;
}

export interface UnitLifecycle {
  state: "active" | "cancelled" | "satisfied" | "superseded";
  eventRef?: SourceRef;
}

export interface ContextUnit {
  unitId: string;
  kind: ContextUnitKind;
  authority: Authority;
  trust: TrustLevel;
  provenance: SourceRef[];
  payload: JsonValue;
  zone: ContextZone;
  lifecycle?: UnitLifecycle;
  originalText?: string;
  criticalExtensions?: string[];
}

export interface AtomicGroup {
  groupId: string;
  unitIds: string[];
}

export interface DependencyEdge {
  edgeId: st
```

## Processing notes
- encoding=utf-8-sig
